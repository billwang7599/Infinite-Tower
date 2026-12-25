import {
  clamp, FIXED_DT, mirrorWay, PLAYER, smoothstep, type GuardKind, type PlayerData, type SwingData, type SwingDir, type Vec2,
  type Vec3, type WielderData,
} from "@infinite-tower/shared";
import { along, carryPose, guardPose, unit } from "../guard.js";
import { playerBlade, STAGGERED } from "../pose.js";
import {
  DRAWBACK, edgeToward, REST_BLADE, wayCut, type BladePose, type BowLook, type WeaponMotion,
} from "../weapons.js";
import { grippedClipPose } from "../clips/clip.js";
import { poseFromClip } from "../clips/person.js";
import { dodgeAt, heldAt, mirrorBody, type HeldSample } from "../clips/heldClip.js";
import { heldOnPerson } from "../clips/heldPerson.js";
import type { PersonBuild } from "./model.js";
import { BREATH, breathOf, plantLegs, strideOf, WALK, walkKey } from "./motion.js";
import { restAt, type JointName } from "./skeleton.js";
import { frameReach, frameShoulder, keptInWorld, rootRise, unturned } from "./frame.js";
import { defeatBody, fallenHands, type Fallen } from "./defeat.js";
import { burstLook } from "../burstLook.js";
import { motionClips } from "../clips/clip.js";
import {
  bendBack, blockWeight, dazedWeight, dodgeWeight, freeHand, mixWeight, staggerWeight, standOn, stayBack, swingWeight,
} from "./weight.js";
import { READY_WEIGHT, type Weight } from "./weightKeys.js";

export const KEY_EASE_TIME = 0.07;
const CREEP_SHARE = 0.25;

const eased = (t: number, span: number, fastTime = KEY_EASE_TIME): number =>
  (1 - CREEP_SHARE) * smoothstep(0, Math.min(fastTime, span), t) + CREEP_SHARE * clamp(t / span, 0, 1);

export function keyed(t: number, at: readonly number[], values: readonly number[], end?: number): number {
  let i = -1;
  while (i + 1 < at.length && at[i + 1]! <= t) i++;
  if (i < 0) return values[0]!;
  const span = Math.max(1e-9, (at[i + 1] ?? end ?? at[i]! + KEY_EASE_TIME) - at[i]!);
  return values[i]! + (values[i + 1]! - values[i]!) * eased(t - at[i]!, span);
}

export const POSED_JOINTS = [
  "root", "hips", "spine", "chest", "neck", "thigh.R", "thigh.L", "shin.R", "shin.L", "foot.R", "foot.L",
] as const satisfies readonly JointName[];
export type PosedJoint = (typeof POSED_JOINTS)[number];
type Axis = "x" | "y" | "z";
/** Per axis, a joint's rotation in its parent's frame (radians, Babylon's Euler): before the first key, then at each. */
export type Track = Partial<Record<Axis, readonly number[]>>;
export interface Clip { at: readonly number[]; end?: number; joints: Partial<Record<PosedJoint, Track>> }

/** A thigh forward by c (−x) and its knee bent by 2c keeps the foot under the hip: a crouch. */
const crouch = (c: readonly number[]): Clip["joints"] => ({
  "thigh.R": { x: c.map((v) => -v) }, "thigh.L": { x: c.map((v) => -v) },
  "shin.R": { x: c.map((v) => 2 * v) }, "shin.L": { x: c.map((v) => 2 * v) },
});

/** Times in seconds unless a clip says otherwise; written for the right hand, mirrored for the left. */
export const CLIPS = {
  /**
   * A relaxed guard: the off hand's foot a little ahead, the sword hand's back and turned out, both knees soft and
   * bent alike (each leg rises as much, so both feet stay on the ground), the feet flat.
   */
  idle: {
    at: [], joints: {
      "thigh.R": { x: [0.06], y: [0.35], z: [0.12] }, "thigh.L": { x: [-0.4], y: [-0.08], z: [-0.1] },
      "shin.R": { x: [0.371] }, "shin.L": { x: [0.56] }, "foot.R": { x: [-0.431] }, "foot.L": { x: [-0.16] },
      hips: { z: [0.025] }, spine: { z: [-0.02] },
    },
  },
  /** For a dodge straight ahead: the root's lean is turned toward the way it goes. */
  dodge: {
    at: [0, 0.6 * PLAYER.dodge.duration], end: PLAYER.dodge.duration,
    joints: {
      ...crouch([0, 0.75, 0.2]), root: { x: [0, 0.85, 0.15] }, spine: { x: [0, 0.3, 0.05] },
      "thigh.R": { x: [0, -0.75, -0.2], z: [0, 0.3, 0.04] }, "thigh.L": { x: [0, -0.75, -0.2], z: [0, -0.3, -0.04] },
    },
  },
  /** Times are shares of the stagger; the roll is toward the sword hand's side. */
  stagger: {
    at: [0, 0.5], end: 1, joints: { root: { x: [0, -0.35, -0.15], z: [0, 0.08, -0.12] }, neck: { x: [0, -0.3, 0] } },
  },
  block: { at: [0], joints: { ...crouch([0, 0.25]), root: { x: [-0.05, -0.05] } } },
  /** Keyed at the swing's own steps: its start, the drive, going live, the follow-through. */
  swing: {
    at: [0, 1, 2, 3],
    joints: {
      "thigh.L": { x: [0, -0.35, -0.32, -0.6, -0.55] }, "shin.L": { x: [0, 0.7, 0.66, 0.62, 0.58] },
      "thigh.R": { x: [0, 0.15, 0.14, 0.42, 0.4] }, "shin.R": { x: [0, 0.35, 0.33, 0.08, 0.08] },
      root: { x: [0, -0.1, -0.05, 0.22, 0.17] }, neck: { x: [0, 0.06, 0.02, -0.12, -0.09] },
    },
  },
  draw: {
    at: [0],
    joints: {
      "thigh.R": { x: [0, -0.12], z: [0, 0.16] }, "thigh.L": { x: [0, 0.1], z: [0, -0.16] },
      "shin.R": { x: [0, 0.22] }, "shin.L": { x: [0, 0.12] }, root: { x: [0, -0.05] }, chest: { x: [0, -0.06] },
    },
  },
  loose: { at: [0, 0.12], joints: { root: { x: [-0.05, -0.12, -0.04] }, neck: { x: [0, 0.08, 0] } } },
  airborne: { at: [], joints: crouch([0.6]) },
} as const satisfies Record<string, Clip>;

export const drawnStep = (swing: SwingData, alpha: number): number => Math.max(0, swing.step - 1 + alpha);

export const SWING_ARC = {
  backRad: DRAWBACK.swingRad, overRad: 0.35, heavyOverRad: 0.8, hitSpeed: 2.5, windupTime: 0.1,
} as const;

const hermite = (u: number, p0: number, m0: number, p1: number, m1: number): number => {
  const u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * p0 + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * p1 + (u3 - u2) * m1;
};

export function swingArc(
  swing: SwingData, alpha: number, backRad: number, overRad: number,
): { set: number; arcRad: number } {
  const { liveAt, endAt } = swing, driveAt = Math.max(1, swing.driveAt), s = Math.min(drawnStep(swing, alpha), endAt);
  const windupTime = SWING_ARC.windupTime, set = smoothstep(0, Math.min(windupTime / FIXED_DT, driveAt), s);
  if (s < driveAt) return { set, arcRad: -backRad * eased(s * FIXED_DT, driveAt * FIXED_DT, windupTime) };
  const creepPerStep = (CREEP_SHARE * backRad) / driveAt, ahead = Math.PI / 2;
  const driveSteps = Math.max(1, liveAt - driveAt), followSteps = Math.max(1, endAt - liveAt);
  // As fast into the hit as the drive allows, no faster than the follow-through can slow from without turning back.
  const hitPerStep = Math.min((SWING_ARC.hitSpeed * (ahead + backRad)) / driveSteps,
    (3 * (ahead + overRad)) / followSteps);
  if (s < liveAt) {
    const u = (s - driveAt) / driveSteps;
    return { set, arcRad: hermite(u, -backRad, -creepPerStep * driveSteps, ahead, hitPerStep * driveSteps) };
  }
  const u = (s - liveAt) / followSteps;
  return { set, arcRad: hermite(u, ahead, hitPerStep * followSteps, Math.PI + overRad, 0) };
}

function swingBlade(
  motion: WeaponMotion, swing: SwingData, alpha: number, held: BladePose,
): { blade: Vec3; edge: Vec3 | null; handBlade: Vec3; handZ: number; arcRad: number; set: number } {
  const cut = wayCut(swing.way, true), stab = swing.way === "stab", heavy = swing.attack === "heavy";
  const backRad = stab ? Math.PI / 2 : SWING_ARC.backRad * (heavy ? DRAWBACK.heavyFactor : 1);
  // A cut ending low would follow through into its own legs.
  const overRad = stab ? 0 : (heavy ? SWING_ARC.heavyOverRad : SWING_ARC.overRad) * (1 + Math.min(0, cut.y));
  const { set, arcRad } = swingArc(swing, alpha, backRad, overRad);
  if (stab) {
    const ahead = motion.stroke(cut, 0.5), pulledZ = motion.windup(cut, 1, held).handZ;
    const handZ = ahead.handZ + ((ahead.handZ - pulledZ) / 2) * (Math.sin(arcRad) - 1);
    return { blade: ahead.blade, edge: ahead.edge ?? null, handBlade: ahead.blade, handZ, arcRad, set };
  }
  const along = motion.stroke(cut, arcRad / Math.PI);
  // Drawn back past the start or swung on past the end, the hand goes a share of the way round with the blade.
  const handRad = clamp(arcRad, -HAND_FOLLOW * backRad, Math.PI + HAND_FOLLOW * overRad);
  const handBlade = motion.stroke(cut, handRad / Math.PI).blade;
  return { blade: along.blade, edge: along.edge ?? null, handBlade, handZ: along.handZ, arcRad, set };
}

/** Of the blade's turn past either end of its arc, the share the hand follows, so the wrist needn't bend too far. */
const HAND_FOLLOW = 0.65;
/** The motions are sized for this arm (the kobold's). */
const MOTION_ARM_M = PLAYER.armReachM;
const PIVOT_OUT = 0.55;
const PIVOT_DROP = 0.3;
const HAND_ARC = 0.35;
const TWIST_RAD = 0.6;
/** How the body's turn toward the blade is shared out, hips to chest; the neck turns back by its own share. */
const TWIST_SHARES = { hips: 0.4, spine: 0.3, chest: 0.3, neck: -0.6 } as const;
const BEND_RAD = 0.15;
/** A run's forward lean (rad) at its full speed (m/s, the run's at agility 10). */
const RUN_LEAN_RAD = 0.32;
const BURST_RUN_SPEED = 9;
const PULL_LEAN_RAD = 0.2;
/** The sword hand's share of the walk's arm swing. */
const SWORD_ARM_SWING = 0.35;
/** Drawn, the bow hand is this far (m) out to its side, near upright: the shoulder camera sees it all past the body. */
const BOW_DRAWN = { outM: 0.32, cantRad: 0.12 } as const;
/** How far the body turns side-on drawing, hips to chest; the neck turns back to look down the arrow. */
const DRAW_TWIST = { hips: -0.25, spine: -0.25, chest: -0.3, neck: 0.7 } as const;
const LOOSED_FLICK_M = 0.06;
/** At rest it hangs at the side, its top leaning out (`blade.x`) and ahead. */
const BOW_CARRY = { outM: 0.12, drop: 0.75, aheadM: 0.08, blade: { x: 0.1, y: 0.9, z: 0.4 } } as const;
const THIGH_M = -restAt("shin.R", "medium").y, SHIN_M = -restAt("foot.R", "medium").y;
/** After touching down the knees give by up to `crouchRad` (a crouch's thigh angle) over `durationTime`. */
export const LANDING = { durationTime: 0.22, crouchRad: 0.32 } as const;

/** How far (m) a leg's foot rises toward its hip from hanging straight. */
export function legDrop(thigh: Vec3, shin: Vec3): number {
  return THIGH_M + SHIN_M - Math.cos(thigh.z) * (THIGH_M * Math.cos(thigh.x) + SHIN_M * Math.cos(thigh.x + shin.x));
}

/** In the model's frame, feet at 0 and +z ahead. */
export interface PersonPose {
  blade: Vec3;
  /** Its hand's +x; null (a bow): turned the shortest way from upright. */
  edge: Vec3 | null;
  hand: Vec3;
  offHand: Vec3;
  off: { blade: Vec3; edge: Vec3 } | null;
  held: { way: SwingDir | null; block: GuardKind | null } | null;
  gripped: boolean;
  grip: number;
  joints: Record<PosedJoint, Vec3>;
  /** The root's height (m), down as the knees bend so the feet stay on the ground. */
  rootY: number;
  /** Beaten: where the hands and what's in them fall to, on the ground, and how far (m) the root slides. */
  fallen?: Fallen;
  slideZ?: number;
  /**
   * The body as the fight's pose has it, before its weight is laid on (weight.ts): the hands are in this root's frame,
   * and everything held is reached from here (animation.ts), so it never moves with the weight.
   */
  under: Under;
  /** How far (m) the body's weight moves the root from there. */
  shift: Vec3;
  /** The other hand holds nothing and is put to use by the weight. */
  offFree: boolean;
  /** Walking: the legs and root's height are exact, so a planted foot stays put. */
  legsExact: boolean;
  /** How much higher (m) the body's legs hold the root than the swing frame's (frame.ts); the hands make up for it. */
  frameRise?: number;
  swing: { at: SwingData; alpha: number; set: number } | null;
}

/** `weighs`: a weight is laid on it; without, this body is the one drawn. */
export interface Under { weighs: boolean; rootY: number; hips: Vec3; spine: Vec3; chest: Vec3 }

export interface PersonMoment {
  build: PersonBuild;
  /** 1: the blade in the right hand. */
  side: 1 | -1;
  alive: boolean;
  /** In the model's frame. */
  dodge: Vec2;
  stagger: { left: number; of: number; broken?: number };
  deadTime: number;
  /** Seconds, for breathing. */
  time: number;
  /** `phase` in radians, 2π a stride; `speed` m/s along `way`, a unit vector in the model's frame. */
  walk: { phase: number; speed: number; way: Vec2 };
  /** 1 on touching down, to 0 as the landing's squash ends. */
  landing?: number;
  bow?: BowLook & { drawn: number; flick?: number };
  alpha?: number;
  guard?: GuardKind | null;
  twoHanded?: boolean;
  grip?: number;
  /** How long the guard takes to raise (s): a held block's clip settles in this. */
  guardShiftTime?: number;
  /** A reaction's moment (clips/reactions.ts), drawn on top of whatever it's doing. */
  reaction?: HeldSample | null;
}

type Doing = Pick<PlayerData, "action" | "actionTime" | "way" | "grounded">;
const OFF_HAND_ACTIONS: readonly PlayerData["action"][] = ["chant", "cast", "beam", "write", "use", "bag"];

const MIRRORED = Object.fromEntries(POSED_JOINTS.map((j) => [j, j.replace(/\.R$/, ".X").replace(/\.L$/, ".R")
  .replace(/\.X$/, ".L")])) as Record<PosedJoint, PosedJoint>;

interface Playing { scale?: Partial<Record<PosedJoint, Vec3>>; side?: 1 | -1; weight?: number }

function play(
  joints: PersonPose["joints"], clip: Clip, t: number, { scale = {}, side = 1, weight = 1 }: Playing = {},
): void {
  for (const [name, track] of Object.entries(clip.joints) as [PosedJoint, Track][]) {
    const to = side === 1 ? name : MIRRORED[name];
    for (const axis of ["x", "y", "z"] as const) {
      const values = track[axis], flip = side === -1 && axis !== "x" ? -1 : 1;
      if (values) joints[to][axis] += keyed(t, clip.at, values, clip.end) * (scale[name]?.[axis] ?? 1) * flip * weight;
    }
  }
}

export function personPose(
  player: Doing, wielder: Pick<WielderData, "swing">, motion: WeaponMotion, o: PersonMoment,
): PersonPose {
  const { build: b, side, alive, alpha = 1, guard: kind = null } = o, t = player.actionTime;
  const swing = alive && wielder.swing && drawnStep(wielder.swing, alpha) < wielder.swing.endAt ? wielder.swing : null;
  const blocking = alive && player.action === "block" && kind !== null && !o.bow ? kind : null;
  const reelsTwo = alive && !!o.twoHanded && STAGGERED.includes(player.action);
  const reeled = reelsTwo ? unit({ ...REELING_TWO, x: side * REELING_TWO.x }) : null;
  const held = playerBlade(blocking ? { ...player, action: "none" } : player, { swing: null }, alive, motion);
  const guard = reeled ? { ...held, blade: reeled, handBlade: reeled, edge: edgeToward(reeled) } : held;
  const swung = swing && swingBlade(motion, swing, alpha, { blade: guard.blade, handZ: guard.handZ });
  const { blade, handBlade, handZ } = swung ?? guard;
  const reach = b.reachM, scale = reach / MOTION_ARM_M;
  const pivot = { x: side * b.shoulderM * PIVOT_OUT, y: b.shoulderY - reach * PIVOT_DROP, z: 0 };
  const arc = reach * HAND_ARC;
  const joints = Object.fromEntries(POSED_JOINTS.map((j) => [j, { x: 0, y: 0, z: 0 }])) as PersonPose["joints"];
  const twist = alive && (!blocking || blocking === "shield") ? TWIST_RAD * blade.x : 0;
  const gripped = alive && !!o.twoHanded && !o.bow && !OFF_HAND_ACTIONS.includes(player.action);
  const offHeld = alive && !o.bow && (kind === "dual" || kind === "shield") ? kind : null;
  if (alive) {
    for (const [j, share] of Object.entries(TWIST_SHARES)) joints[j as PosedJoint].y = share * twist;
    joints.spine.x = joints.chest.x = -BEND_RAD * blade.y / 2;
  }
  const carry = offHeld && carryPose(offHeld, side, { y: b.shoulderY, z: 0 });
  // Hanging under its shoulder, which the body's twist carries round.
  const hangX = carry ? carry.offHand.x : -side * (b.shoulderM + 0.03), hangZ = carry ? carry.offHand.z : 0.05;
  const restOff: Vec3 = {
    x: hangX * Math.cos(twist) + hangZ * Math.sin(twist),
    y: carry ? carry.offHand.y : b.shoulderY - reach * 0.95,
    z: hangZ * Math.cos(twist) - hangX * Math.sin(twist),
  };
  const p: PersonPose = {
    blade, edge: swung ? swung.edge : guard.edge,
    hand: { x: pivot.x + handBlade.x * arc, y: pivot.y + handBlade.y * arc, z: handZ * scale + handBlade.z * arc },
    offHand: restOff,
    off: carry ? carry.off : null,
    held: alive && !o.bow && !STAGGERED.includes(player.action) ? { way: player.way, block: blocking } : null,
    gripped, grip: o.bow ? 0 : smoothstep(0, 1, o.grip ?? +gripped),
    joints, rootY: 0, shift: { x: 0, y: 0, z: 0 }, offFree: false,
    under: { weighs: false, rootY: 0, hips: joints.hips, spine: joints.spine, chest: joints.chest },
    legsExact: false, swing: swing && swung && { at: swing, alpha, set: swung.set },
  };
  const towardOff = (to: Vec3) => {
    const k = keyed(t, [0], [0, 1]);
    p.offHand = { x: restOff.x + (to.x - restOff.x) * k, y: restOff.y + (to.y - restOff.y) * k,
      z: restOff.z + (to.z - restOff.z) * k };
  };

  const walking = alive && player.grounded && o.walk.speed > 0 && (player.action === "none" || player.action === "run");
  let clipped = false, ownGrip = false;
  if (!alive) {
    p.slideZ = defeatBody(joints, o.deadTime, side);
    p.fallen = fallenHands(b, o.deadTime, side);
    return p;
  } else if (swing && swung) {
    // With the other hand on the grip, the two-handed cut: its hilt already rides where both arms reach.
    const clip = grippedClipPose(swing, alpha, side, p.grip);
    clipped = !!clip;
    ownGrip = !!clip?.ownGrip;
    if (clip) {
      poseFromClip(p, clip, b, side, swing.way,
        ownGrip ? 1 : GRIPPED_TURN_SHARE + (1 - GRIPPED_TURN_SHARE) * (1 - p.grip), ownGrip ? p.grip : 0);
    } else swingBody(joints, swing, swung.arcRad, alpha, side);
  } else {
    switch (player.action) {
      case "dodge": {
        const clip = CLIPS.dodge, made = dodgeAt(t / PLAYER.dodge.duration, o.dodge);
        // A dodge goes its own way whichever hand holds the sword: only what's held is mirrored for the left.
        if (made) {
          heldOnPerson(p, side === 1 ? made : mirrorBody(made), side);
          break;
        }
        play(joints, clip, t, { scale: { root: { x: o.dodge.z, y: 1, z: 1 } } });
        joints.root.z -= keyed(t, clip.at, clip.joints.root.x) * o.dodge.x;
        break;
      }
      case "stagger": {
        const { at, end, joints: keys } = CLIPS.stagger, { left, of } = o.stagger;
        const made = o.stagger.broken !== undefined ? heldAt("daze", { t: o.stagger.broken, inTime: 0.15 })
          : heldAt("stagger", { share: of > 0 ? 1 - left / of : 1 });
        if (made) heldOnPerson(p, made, side);
        else {
          play(joints, { at: at.map((share) => share * of), end: end * of, joints: keys }, of - left,
            { scale: { root: { x: 1, y: 1, z: side } } });
        }
        break;
      }
      case "block": {
        if (blocking) Object.assign(p, guardPose(blocking, side, { y: b.shoulderY, z: 0 }, p.grip));
        const made = heldAt("block", { t, ...(o.guardShiftTime !== undefined && { inTime: o.guardShiftTime }) });
        if (made) heldOnPerson(p, made, side);
        else play(joints, CLIPS.block, t);
        break;
      }
      case "chant":
        towardOff({ x: -side * 0.08, y: b.shoulderY - 0.05, z: reach * 0.85 });
        break;
      case "cast":
      case "beam":
        towardOff({ x: -side * 0.04, y: b.shoulderY, z: reach });
        joints.root.x = 0.08;
        break;
      case "write":
        towardOff({ x: -side * 0.06, y: b.shoulderY - reach * 0.5, z: reach * 0.6 });
        break;
      case "use":
        towardOff({ x: -side * 0.04, y: b.headY - b.headM * 0.4, z: b.headM * 1.8 });
        break;
      case "bag":
        towardOff({ x: -side * 0.1, y: b.waistY, z: reach * 0.5 });
        break;
      case "run":
        // Leaning into it, more the faster it goes.
        joints.root.x += RUN_LEAN_RAD * Math.min(1, o.walk.speed / BURST_RUN_SPEED);
        joints.chest.x += RUN_LEAN_RAD * 0.3;
        break;
      case "none":
        if (!walking) play(joints, CLIPS.idle, 0, { side });
        if (o.bow) {
          const { x, y, z } = BOW_CARRY.blade, l = Math.hypot(x, y, z);
          p.blade = { x: (side * x) / l, y: y / l, z: z / l };
          p.hand = {
            x: side * (b.shoulderM + BOW_CARRY.outM), y: b.shoulderY - reach * BOW_CARRY.drop, z: BOW_CARRY.aheadM,
          };
        }
        break;
      case "draw":
      case "loose":
        if (o.bow) {
          drawPose(p, o.bow, b, side);
          play(joints, CLIPS.draw, player.action === "draw" ? t : 1, { side });
          if (player.action === "loose") play(joints, CLIPS.loose, t);
        }
        break;
    }
  }
  const burst = alive && swing ? burstLook(swing, drawnStep(swing, alpha)) : null;
  if (burst) {
    joints.root.x += burst.lean;
    play(joints, { at: [], joints: crouch([burst.crouch]) }, 0);
  }
  if (alive && o.reaction) heldOnPerson(p, o.reaction, side);
  // A clip turns the body its own way: the hilt held in both hands stays before the chest as it's turned.
  const turned = clipped ? joints.hips.y + joints.spine.y + joints.chest.y : twist;
  // A two-handed clip places the hilt itself, once the body has eased into it.
  const pinned = ownGrip ? p.grip * Math.sqrt(1 - (p.swing?.set ?? 1)) : p.grip;
  if (pinned > 0) gripBoth(p, b, side, turned, (handZ - REST_BLADE.handZ) * scale, pinned);
  if (alive && !player.grounded) play(joints, CLIPS.airborne, 0);
  const landing = alive && player.grounded ? LANDING.crouchRad * Math.sin(Math.PI * (o.landing ?? 0)) : 0;
  if (landing && !walking) play(joints, { at: [], joints: crouch([landing]) }, 0);
  const walkY = walking ? walk(p, o.walk, b, side, (THIGH_M + SHIN_M) * (1 - Math.cos(landing))) : 0;
  if (alive && !walking) {
    const breath = breathOf(o.time);
    joints.chest.x -= BREATH.chestRad * breath;
    joints.spine.x -= BREATH.spineRad * breath;
    joints.neck.x += BREATH.neckRad * breath;
    joints.hips.z += BREATH.swayRad * breathOf(o.time / 2);
  }
  for (const s of ["R", "L"] as const) joints[`foot.${s}`].x -= joints[`thigh.${s}`].x + joints[`shin.${s}`].x;
  p.legsExact = walking;
  p.rootY = walking ? walkY
    : -Math.min(legDrop(joints["thigh.R"], joints["shin.R"]), legDrop(joints["thigh.L"], joints["shin.L"]))
      + (burst?.leapM ?? 0);
  // The body's legs aren't the swing frame's: the hands stay where the frame's body would put them (frame.ts).
  const rise = rootRise({ thighR: joints["thigh.R"], shinR: joints["shin.R"], thighL: joints["thigh.L"],
    shinL: joints["shin.L"] }, walking ? { s: strideOf(o.walk.speed, Math.abs(o.walk.way.x)), lean: joints.root.x,
    dip: 1 - Math.cos(landing) } : null);
  const reached = (hand: Vec3, s: 1 | -1) =>
    keptInWorld(frameReach(frameShoulder(joints, s, b.look.body), hand), rise, joints.root);
  p.frameRise = rise;
  p.hand = reached(p.hand, side);
  // The frame's arm fell short of a drawn bow's string, reaching across the body; this one takes it.
  p.offHand = o.bow ? keptInWorld(p.offHand, rise, joints.root) : reached(p.offHand, -side as 1 | -1);
  const weighs = alive && !o.bow && motionClips();
  p.under = { weighs, rootY: p.rootY, hips: joints.hips, spine: joints.spine, chest: joints.chest };
  if (weighs) layWeight(p, player, o, swing, walking, !offHeld && (!gripped || p.grip < 1), burst?.leapM ?? 0);
  return p;
}

/** The free hand keeps to the ready stance's place in these; the others put it to use. */
const FREE_ARM: readonly PlayerData["action"][] = ["none", "attack", "dodge", "stagger"];
/** Of the walk's arm swing, the share a hand held ready still takes. */
const READY_ARM_SWING = 0.5;

/** The free hand is at least this far (m) from the sword's. */
const FREE_ROOM_M = 0.26;
/** Of how far the body stays back for its arms, the share its feet go with it. */
const FEET_FOLLOW = 0.5;

function weightNow(player: Doing, o: PersonMoment, swing: SwingData | null): Weight {
  const t = player.actionTime;
  if (swing) return swingWeight(swing, drawnStep(swing, o.alpha ?? 1), o.side === 1 ? swing.way : mirrorWay(swing.way));
  if (player.action === "dodge") return dodgeWeight(t / PLAYER.dodge.duration, o.dodge, o.side);
  if (player.action === "stagger") {
    const { left, of, broken } = o.stagger;
    return broken !== undefined ? dazedWeight(broken) : staggerWeight(of > 0 ? 1 - left / of : 1);
  }
  // A copy: layWeight moves it.
  return player.action === "block" && o.guard ? blockWeight(o.guard === "shield", t, o.guardShiftTime ?? KEY_EASE_TIME)
    : mixWeight(READY_WEIGHT, READY_WEIGHT, 0);
}

/** The body's weight laid under the finished pose (weight.ts): everything held stays where it is in the world. */
function layWeight(
  p: PersonPose, player: Doing, o: PersonMoment, swing: SwingData | null, walking: boolean, handFree: boolean, leapM: number,
): void {
  const w = weightNow(player, o, swing), { side, build: b } = o, stands = player.grounded && !walking;
  bendBack(p.joints, w, side, stands, p.grip);
  if (stands) {
    const main = side === 1 ? "R" : "L", other = side === 1 ? "L" : "R", gripAt = along(p.hand, p.blade, -OFF_GRIP_M);
    const back = (offHand: Vec3 | null) =>
      stayBack(p.joints, w, side, b.look.body, { [main]: p.hand, [other]: offHand } as Record<"R" | "L", Vec3 | null>);
    // Taking hold of the hilt, or letting go, the other arm comes to count as its hand does.
    const free = p.grip < 1 ? back(handFree || p.gripped ? null : p.offHand) : 0;
    const backM = p.grip > 0 ? free + (back(gripAt) - free) * p.grip : free;
    w.pelvis.z -= backM;
    for (const foot of [w.front, w.back]) foot.at.z -= backM * FEET_FOLLOW;
    const root = standOn(p.joints, w, side, b.look.body, p.rootY, leapM);
    p.shift = { x: root.x, y: root.y - p.rootY, z: root.z };
    p.rootY = root.y;
  }
  p.offFree = handFree;
  if (!handFree || !FREE_ARM.includes(player.action)) return;
  const at = freeHand(w, side, { x: p.shift.x, y: p.rootY, z: p.shift.z });
  if (walking) at.z += walkKey(o.walk.phase / (2 * Math.PI) + (side === 1 ? 0 : 0.5), WALK.arm) * READY_ARM_SWING;
  const free = unturned({ x: at.x, y: at.y - p.under.rootY, z: at.z }, p.joints.root);
  // The sword held on that side, the free hand makes room for it.
  const room = FREE_ROOM_M ** 2 - (free.y - p.hand.y) ** 2 - (free.z - p.hand.z) ** 2;
  if (room > 0) free.x = side * Math.min(side * free.x, side * p.hand.x - Math.sqrt(room));
  p.offHand = free;
}

function swingBody(joints: PersonPose["joints"], swing: SwingData, arcRad: number, alpha: number, side: 1 | -1): void {
  joints.root.x -= PULL_LEAN_RAD * Math.max(0, -arcRad) / SWING_ARC.backRad;
  const keys = [0, swing.driveAt, swing.liveAt, swing.liveUntil].map((step) => step * FIXED_DT);
  play(joints, { at: keys, end: swing.endAt * FIXED_DT, joints: CLIPS.swing.joints },
    drawnStep(swing, alpha) * FIXED_DT, { side });
}

export const OFF_GRIP_M = 0.1;
/** Reeling with both hands on the hilt, the blade is knocked up and back toward the sword side (the right hand's). */
export const REELING_TWO = { x: 0.5, y: 0.6, z: 0.35 } as const;
/**
 * With both hands on the hilt and no two-handed clip for the swing, the one-handed clip's body turns this share as
 * far: both arms stay before the chest.
 */
export const GRIPPED_TURN_SHARE = 0.8;
// The arms can't follow a swing round together, so the hilt's middle (shares of reach) stays before the chest.
export const TWO_HANDED = { mid: { x: 0.05, y: 0.15, z: 0.55 }, pullShare: 0.05, liftFromZ: 0.2, lift: 1.5 } as const;

export const easeGrip = (grip: number, gripped: boolean, dt: number, shiftTime: number): number =>
  clamp(grip + (gripped ? dt : -dt) / shiftTime, 0, 1);

function gripBoth(p: PersonPose, b: PersonBuild, side: 1 | -1, twist: number, pullM: number, k: number): void {
  const { mid, pullShare, liftFromZ, lift } = TWO_HANDED, reach = b.reachM;
  if (p.blade.z < liftFromZ) {
    p.blade = unit({ ...p.blade, y: p.blade.y + (liftFromZ - p.blade.z) * lift * k });
    p.edge &&= edgeToward(p.blade, p.edge);
  }
  const x = side * mid.x * reach, z = mid.z * reach + pullM * pullShare, c = Math.cos(twist), s = Math.sin(twist);
  const y = p.held?.block ? p.hand.y : b.shoulderY - mid.y * reach;
  const two = along({ x: x * c + z * s, y, z: z * c - x * s }, p.blade, OFF_GRIP_M / 2);
  p.hand = { x: p.hand.x + (two.x - p.hand.x) * k, y: p.hand.y + (two.y - p.hand.y) * k,
    z: p.hand.z + (two.z - p.hand.z) * k };
}

function walk(
  p: PersonPose, { phase, speed, way }: PersonMoment["walk"], b: PersonBuild, side: 1 | -1, dipM: number,
): number {
  const { joints } = p, share = phase / (2 * Math.PI), amp = Math.min(1, speed / PLAYER.moveSpeed);
  const at = (keys: readonly number[], half = 0) => amp * walkKey(share + half, keys);
  joints.hips.y += at(WALK.hips);
  joints.chest.y += at(WALK.chest);
  joints.neck.y += at(WALK.neck);
  joints.root.x += amp * WALK.leanRad * way.z;
  const rootY = plantLegs(joints, share, strideOf(speed, Math.abs(way.x)), way, b.look.body, dipM);
  const scale = b.reachM / MOTION_ARM_M;
  const offHalf = side === 1 ? 0 : 0.5;
  p.offHand = { ...p.offHand, z: p.offHand.z + at(WALK.arm, offHalf) * scale };
  p.hand = { ...p.hand, z: p.hand.z + at(WALK.arm, 0.5 - offHalf) * scale * SWORD_ARM_SWING };
  return rootY;
}

function drawPose(p: PersonPose, bow: NonNullable<PersonMoment["bow"]>, b: PersonBuild, side: 1 | -1): void {
  const y = b.shoulderY + 0.04, z = b.reachM + 0.05;
  p.blade = { x: side * Math.sin(BOW_DRAWN.cantRad), y: Math.cos(BOW_DRAWN.cantRad), z: 0 };
  p.hand = { x: side * BOW_DRAWN.outM, y, z };
  const back = bow.braceM + bow.drawM * bow.drawn;
  p.offHand = { x: p.hand.x - side * LOOSED_FLICK_M * (bow.flick ?? 0), y, z: z - back };
  for (const [j, turn] of Object.entries(DRAW_TWIST)) p.joints[j as PosedJoint].y = side * turn;
  p.joints.spine.x = p.joints.chest.x = 0;
}
