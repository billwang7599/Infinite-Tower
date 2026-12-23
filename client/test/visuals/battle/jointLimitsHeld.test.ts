import assert from "node:assert/strict";
import { afterEach, describe, test } from "node:test";
import { NullEngine, Quaternion, Scene, StandardMaterial, TransformNode, Vector3, type AbstractMesh } from "@babylonjs/core";
import {
  BASE_STATS, Body, PLAYER_LOOK, Enemy, FighterStats, FIXED_DT, Health, newWielder, PLAYER, Skilled, WAYS,
  WeaponAttack, WEAPONS, Wielder, World, type EnemyData, type EnemyState, type Entity, type GuardKind, type PlayerData,
  type SkilledData, type SwingData, type Vec2, type WeaponAttackData, type WeaponId,
} from "@infinite-tower/shared";
import { CAMERA_VIEWS } from "../../../src/modes/battle/camera.js";
import { Blend } from "../../../src/modes/battle/context.js";
import { orbitBack } from "../../../src/modes/orbit.js";
import { JOINT_LIMITS } from "../../../src/visuals/battle/arm.js";
import { BLADE_FROM_M, holdBlade, holdingOf } from "../../../src/visuals/battle/blade.js";
import { setMotionClips } from "../../../src/visuals/battle/clips/clip.js";
import { heldAt, type HeldSample } from "../../../src/visuals/battle/clips/heldClip.js";
import { react, type ReactionKind } from "../../../src/visuals/battle/clips/reactions.js";
import { holdInView, restShoulders } from "../../../src/visuals/battle/firstPerson.js";
import {
  easeArms, guardShiftTime, heldKey, newPerson, reachArms, type PersonDrawing, type ShownArms,
} from "../../../src/visuals/battle/person/animation.js";
import { buildPerson, personBuild } from "../../../src/visuals/battle/person/model.js";
import { easeGrip, personPose, POSED_JOINTS, type PersonPose } from "../../../src/visuals/battle/person/pose.js";
import type { Joints } from "../../../src/visuals/battle/person/skeleton.js";
import type { ArenaScene } from "../../../src/visuals/battle/scene.js";
import { MOTIONS, WEAPON_LOOKS } from "../../../src/visuals/battle/weapons.js";
import type { Sky } from "../../../src/visuals/sky/sky.js";
import { koboldGreatswordVisual } from "../../../src/visuals/enemies/kobold-greatsword/animation.js";
import { koboldSwordsmanVisual } from "../../../src/visuals/enemies/kobold-swordsman/animation.js";
import type { KoboldModel } from "../../../src/visuals/enemies/kobold-swordsman/model.js";
import { playerDoing } from "../../fixtures/players.js";
import { swingAt } from "../../fixtures/swings.js";

// The held and interrupted motions (clips/heldClip.ts) and the moves between them and the swings, frame by frame with
// the arms eased as the game eases them: every elbow and wrist stays within #358's joint limits.

const sky = { castShadows: (_m: AbstractMesh) => {} } as unknown as Sky;
const BUILD = personBuild(PLAYER_LOOK);
const EPS_RAD = 1e-3, PER_SEC = 60, DT = 1 / PER_SEC;
const SHIFT_TIME = guardShiftTime(WEAPONS.sword);

const angle = (a: Vector3, b: Vector3): number =>
  Math.acos(Math.max(-1, Math.min(1, Vector3.Dot(a.normalizeToNew(), b.normalizeToNew()))));
const deg = (rad: number): string => `${((rad * 180) / Math.PI).toFixed(0)}°`;

interface Worst { elbow: number; elbowAt: string; wrist: number; wristAt: string; frames: number }
const newWorst = (): Worst => ({ elbow: 0, elbowAt: "", wrist: 0, wristAt: "", frames: 0 });

function note(w: Worst, shoulder: Vector3, elbow: Vector3, hand: Vector3, blade: Vector3, what: string): void {
  const fore = hand.subtract(elbow), fold = angle(elbow.subtract(shoulder), fore), wrist = angle(fore, blade);
  w.frames++;
  if (fold > w.elbow) Object.assign(w, { elbow: fold, elbowAt: what });
  if (wrist > w.wrist) Object.assign(w, { wrist, wristAt: what });
}

function within(w: Worst, who: string): void {
  assert.ok(w.frames > 0, `${who}: nothing checked`);
  assert.ok(w.elbow <= JOINT_LIMITS.elbowFoldRad + EPS_RAD, `${who}: the elbow folds ${deg(w.elbow)} at ${w.elbowAt}`);
  assert.ok(w.wrist <= JOINT_LIMITS.wristRad + EPS_RAD, `${who}: the wrist bends ${deg(w.wrist)} at ${w.wristAt}`);
}

function noteArm(w: Worst, joints: Joints, s: "R" | "L", what: string): void {
  const at = (j: keyof Joints) => joints[j].computeWorldMatrix(true).getTranslation();
  const blade = Vector3.TransformNormal(Vector3.Up(), joints[`grip.${s}`].computeWorldMatrix(true));
  note(w, at(`upper_arm.${s}`), at(`forearm.${s}`), at(`hand.${s}`), blade, what);
}

// --- what the player does, frame by frame ------------------------------------------------------------------------

/** One drawn frame: what it's doing, and any clip-made reaction on top. */
interface Frame {
  what: string;
  player: PlayerData;
  swing: SwingData | null;
  alpha: number;
  dodge?: Vec2;
  stagger?: { left: number; of: number };
  reaction?: HeldSample | null;
}

const frames = (time: number, make: (t: number) => Omit<Frame, "alpha"> & { alpha?: number }): Frame[] =>
  Array.from({ length: Math.ceil(time * PER_SEC) }, (_, i) => ({ alpha: 1, ...make(i * DT) }));

const doing = (what: string, action: PlayerData["action"], time: number, extra: Partial<Frame> = {}): Frame[] =>
  frames(time, (t) => ({ what: `${what} ${t.toFixed(2)}s`, player: playerDoing(action, t), swing: null, ...extra }));

/** A swing's frames up to (not into) its `untilStep`, at the drawing's rate. */
function swinging(attack: "light" | "heavy", way: (typeof WAYS)[number], untilStep = Infinity): Frame[] {
  const out: Frame[] = [], last = swingAt(attack, way, 0);
  for (let i = 0; i < last.endAt * FIXED_DT * PER_SEC; i++) {
    const clock = i * DT / FIXED_DT, step = Math.floor(clock) + 1;
    if (step > untilStep) break;
    const sw = swingAt(attack, way, step);
    out.push({ what: `${attack} ${way} step ${step}`, player: playerDoing("attack", 1, way === "stab" ? null : way),
      swing: sw, alpha: clock % 1 });
  }
  return out;
}

const reacting = (kind: ReactionKind, time: number, action: "none" | "block"): Frame[] =>
  frames(time, (t) => ({ what: `${kind} while ${action} ${t.toFixed(2)}s`, player: playerDoing(action, 1),
    swing: null, reaction: heldAt(kind, { share: t / time }) }));

const DODGE_WAYS: readonly Vec2[] = [-1, 0, 1].flatMap((x) => [-1, 0, 1].flatMap((z) =>
  x || z ? [{ x: x / Math.hypot(x, z), z: z / Math.hypot(x, z) }] : []));

/** Each a run of frames from one motion into the next, as the fight would draw them. */
function sequences(swings: boolean): Frame[][] {
  const out: Frame[][] = [
    // A held block: settling in, then held long enough to loop.
    [...doing("guard", "none", 0.2), ...doing("block", "block", 3)],
    // Hits while blocking: pushed back, then a perfect block, then held on.
    [...doing("block", "block", 0.4), ...reacting("pushed", 0.3, "block"), ...reacting("pushed", 0.6, "block"),
      ...reacting("perfect", 0.22, "block"), ...doing("block after", "block", 0.3), ...doing("dropped", "none", 0.3)],
    // Staggered from a guard and from a block (a broken guard).
    [...doing("guard", "none", 0.2), ...staggered(0.5), ...doing("block", "block", 0.4), ...staggered(0.8),
      ...doing("guard", "none", 0.3)],
  ];
  for (const way of DODGE_WAYS) {
    const dodge = doing(`dodge ${way.x.toFixed(1)},${way.z.toFixed(1)}`, "dodge", PLAYER.dodge.duration, { dodge: way });
    out.push([...doing("guard", "none", 0.2), ...dodge, ...doing("block", "block", 0.3), ...dodge,
      ...doing("guard", "none", 0.3)]);
  }
  if (!swings) return out;
  for (const way of WAYS) {
    for (const attack of ["light", "heavy"] as const) {
      const full = swinging(attack, way), sw = swingAt(attack, way, 0);
      // Swing into a block, and from a block into the swing.
      out.push([...doing("block", "block", 0.4), ...full, ...doing("block after the swing", "block", 0.5)]);
      // Staggered as its blade goes live, and parried as it does (a parry ends your swing).
      out.push([...swinging(attack, way, sw.liveAt), ...staggered(0.5), ...doing("guard", "none", 0.3)]);
      out.push([...swinging(attack, way, sw.liveAt + 2), ...reacting("parry", 0.22, "none"),
        ...doing("guard", "none", 0.3)]);
      // Dodging as a swing ends.
      out.push([...full, ...doing("dodge after", "dodge", PLAYER.dodge.duration, { dodge: { x: 0, z: -1 } })]);
    }
    // A heavy feinted in its wind-up pulls back into the block.
    const heavy = swingAt("heavy", way, 0);
    out.push([...swinging("heavy", way, Math.floor(heavy.driveAt * 0.6)), ...doing("block after a feint", "block", 0.5)]);
  }
  return out;
}

function staggered(of: number): Frame[] {
  return frames(of, (t) => ({ what: `stagger ${t.toFixed(2)}/${of}s`, player: playerDoing("stagger", 0.1),
    swing: null, stagger: { left: of - t, of } }));
}

const poseOf = (f: Frame, side: 1 | -1, guard: GuardKind, twoHanded: boolean, grip?: number): PersonPose =>
  personPose(f.player, { swing: f.swing }, MOTIONS.melee, {
    build: BUILD, side, alive: true, dodge: f.dodge ?? { x: 0, z: 1 }, stagger: f.stagger ?? { left: 0, of: 0 },
    deadTime: 0, time: 0, walk: { phase: 0, speed: 0, way: { x: 0, z: 1 } }, alpha: f.alpha, guard, twoHanded,
    guardShiftTime: SHIFT_TIME, reaction: f.reaction ?? null, ...(grip !== undefined && { grip }),
  });

const GUARDS: readonly GuardKind[] = ["one", "dual", "shield"];
const offLook = (guard: GuardKind) => guard === "dual" ? WEAPON_LOOKS["kobold-blade"] : null;

describe("the 3D player's held motions bend its arms only as real ones can", () => {
  afterEach(() => setMotionClips(true));

  // Its body, the arms eased toward each pose as the game eases them (person/animation.ts framePerson).
  function body(guards: readonly GuardKind[], swings: boolean, twoHanded = false): void {
    const scene = new Scene(new NullEngine());
    const { joints } = buildPerson({ scene, sky }, 1, new TransformNode("player", scene), BUILD);
    const worst = newWorst(), wanted = { hand: new Vector3(), holding: new Quaternion(), offHand: new Vector3(),
      offHolding: new Quaternion() };
    for (const guard of guards) {
      for (const side of [1, -1] as const) {
        const s = side === 1 ? "R" : "L";
        for (const run of sequences(swings)) {
          let held: ShownArms | null = null, grip: number | null = null;
          for (const f of run) {
            // The other hand eases on and off the hilt as the game eases it (framePerson).
            const p = poseOf(f, side, guard, twoHanded, grip ?? undefined);
            grip = easeGrip(grip ?? +p.gripped, p.gripped, DT, SHIFT_TIME);
            for (const name of POSED_JOINTS) joints[name].rotation.set(p.joints[name].x, p.joints[name].y, p.joints[name].z);
            joints.root.position.y = p.rootY;
            wanted.hand.set(p.hand.x, p.hand.y, p.hand.z);
            holdingOf(p.blade, p.edge, wanted.holding);
            wanted.offHand.set(p.offHand.x, p.offHand.y, p.offHand.z);
            if (p.off) holdingOf(p.off.blade, p.off.edge, wanted.offHolding);
            else wanted.offHolding.copyFrom(Quaternion.Identity());
            held = easeArms(held, wanted, { key: heldKey(p), side, swung: p.swing && { swing: p.swing.at,
              set: p.swing.set }, shiftTime: SHIFT_TIME, returnTime: SHIFT_TIME, dt: DT,
              ...(p.gripped && { ahead: { x: 0, y: 0, z: 1 } }) });
            reachArms(joints, BUILD.look.body, side, held.hand, held.holding, { hand: held.offHand,
              holding: held.offHolding, held: offLook(guard) }, WEAPON_LOOKS.sword, p.grip);
            const what = `${guard} ${side} ${f.what}`;
            noteArm(worst, joints, s, what);
            if (p.grip > 0) noteArm(worst, joints, s === "R" ? "L" : "R", `${what}, the other hand`);
          }
        }
      }
    }
    scene.dispose();
    within(worst, `its body${twoHanded ? ", both hands on the hilt" : ""}`);
  }

  test("its body: block, hits on the block, stagger and dodge, each guard, either hand", () => body(GUARDS, false));
  test("its body: into and out of every swing (to a block, from a feint, staggered, parried, dodging)", () =>
    body(["one"], true));
  // Both hands on the hilt, the block's blade lies toward the sword side; a stagger knocks the other hand off it.
  test("its body with both hands on the hilt: block, hits on the block, stagger and dodge", () =>
    body(["one"], false, true));

  const fp = CAMERA_VIEWS.fp, feet = { x: 2, y: 0.7, z: -1 }, back = orbitBack(0, fp.lockPitchRad);
  const o = { ...feet, y: feet.y + fp.orbitHeightM };
  const view = { yaw: 0, pitch: fp.lockPitchRad, fovRad: fp.fovRad,
    eye: { x: o.x + back.x * fp.distanceM, y: o.y + back.y * fp.distanceM, z: o.z + back.z * fp.distanceM },
    at: { x: o.x - back.x, y: o.y - back.y, z: o.z - back.z } };

  // Your own body isn't drawn in first person, only the arms.
  function firstPerson(guards: readonly GuardKind[], swings: boolean): void {
    const scene = new Scene(new NullEngine()), node = new TransformNode("player", scene);
    node.position.set(feet.x, feet.y, feet.z);
    const model = buildPerson({ scene, sky }, 1, node, BUILD);
    const ctx = { scene, sky, bows: new Map() } as unknown as ArenaScene;
    const worst = newWorst(), eye = new Vector3(view.eye.x, view.eye.y, view.eye.z);
    const ahead = new Vector3(view.at.x, view.at.y, view.at.z).subtract(eye).normalize();
    let nearest = { depthM: Infinity, at: "" }, mostTurnRad = 0, turnAt = "";
    for (const guard of guards) {
      for (const side of [1, -1] as const) {
        const s = side === 1 ? "R" : "L", blade = holdBlade(ctx, 1 as Entity, model.joints[`grip.${s}`], "sword", 0);
        const grip = model.joints[`grip.${s}`], tipM = BLADE_FROM_M + WEAPON_LOOKS.sword.blade.lengthM;
        const offBlade = guard === "dual"
          ? holdBlade(ctx, 1 as Entity, model.joints[side === 1 ? "grip.L" : "grip.R"], "kobold-blade", 0) : null;
        for (const run of sequences(swings)) {
          const p: PersonDrawing = { ...newPerson(), model, look: PLAYER_LOOK, bladeSide: side, blade, offBlade };
          let last: Vector3 | null = null;
          for (const f of run) {
            p.pose = poseOf(f, side, guard, false);
            for (const name of POSED_JOINTS) {
              model.joints[name].rotation.set(p.pose.joints[name].x, p.pose.joints[name].y, p.pose.joints[name].z);
            }
            restShoulders(p);
            holdInView(p, view, 1, DT);
            const what = `${guard} ${side} ${f.what}`;
            noteArm(worst, model.joints, s, what);
            const from = grip.getAbsolutePosition(), way = Vector3.TransformNormal(Vector3.Up(), grip.getWorldMatrix())
              .normalize();
            for (let m = BLADE_FROM_M; m <= tipM + 1e-9; m += 0.1) {
              const depthM = Vector3.Dot(from.add(way.scale(m)).subtract(eye), ahead);
              if (depthM < nearest.depthM) nearest = { depthM, at: what };
            }
            const turned = last ? Math.acos(Math.min(1, Vector3.Dot(way, last))) : 0;
            if (turned > mostTurnRad) [mostTurnRad, turnAt] = [turned, what];
            last = way;
          }
        }
        blade.root.dispose();
        offBlade?.root.dispose();
      }
    }
    scene.dispose();
    within(worst, "first person");
    // The eye is the camera's distance behind the head's middle.
    assert.ok(nearest.depthM > fp.distanceM, `the blade ${nearest.depthM.toFixed(3)} m ahead of the eye at ${nearest.at}`);
    // No jump: a blade changing its way round mid-turn would jump by most of a half turn.
    assert.ok(mostTurnRad < 1.2, `the blade turned ${mostTurnRad.toFixed(2)} rad in a frame at ${turnAt}`);
  }

  test("first person: block, hits on the block, stagger and dodge, each guard, either hand, the blade ahead of the eye",
    () =>
    firstPerson(GUARDS, false));
  test("first person: into and out of every swing (to a block, from a feint, staggered, parried, dodging), no jumps",
    () => firstPerson(["one"], true));
});

// --- the Kobolds, drawn frame by frame as in a fight -------------------------------------------------------------

describe("a Kobold's held motions bend its sword arm only as a real one can", () => {
  afterEach(() => setMotionClips(true));
  const BLOCK_REACT_TIME = 0.3, ARM_REACH_M = 0.8;
  const KOBOLDS = [[koboldSwordsmanVisual, "kobold-blade"], [koboldGreatswordVisual, "kobold-greatsword"]] as const;

  function noteKobold(w: Worst, m: KoboldModel, what: string): void {
    const arm = m.swordArm, elbow = arm.elbow.position.clone(), hand = arm.hand.position.clone();
    const shoulder = arm.upper.position.scale(2).subtract(elbow);
    const blade = Vector3.Up().applyRotationQuaternion(arm.hand.rotationQuaternion!);
    note(w, shoulder, elbow, hand, blade, what);
  }

  /** Each step: how long, in what state, and what happens as it starts. */
  type Beat = { what: string; time: number; state: EnemyState; duration?: number; swing?: SwingData;
    react?: [ReactionKind, number] };

  function run(visual: typeof koboldSwordsmanVisual, weapon: WeaponId, beats: readonly Beat[], worst: Worst): void {
    const scene = new Scene(new NullEngine()), world = new World(), e = world.spawn();
    world.add(e, Body, { pos: { x: 0, y: 0.9, z: 0 }, vel: { x: 0, y: 0, z: 0 }, centerHeight: 0.9, collider: 0 });
    world.add(e, Health, { hp: 30, max: 30, invuln: 0, hitstun: 0, flash: 0, regenDelay: 0, floor: 0,
      wear: 0, wearDelay: 0, guardBroken: 0, replyHold: 0, grind: 0 });
    world.add(e, Skilled, { chanting: false, casting: null } as unknown as SkilledData);
    world.add(e, FighterStats, BASE_STATS);
    const enemy = world.add(e, Enemy, { def: { radius: 0.5 }, state: "approach", stateTime: 0, duration: 0, yaw: 0 } as
      unknown as EnemyData);
    const wielder = world.add(e, Wielder, newWielder({ rightHand: weapon, leftHand: null, active: "rightHand" },
      ARM_REACH_M));
    world.add(e, WeaponAttack, { def: { blockReactTime: BLOCK_REACT_TIME } } as unknown as WeaponAttackData);
    const ctx = {
      scene, sky: { castShadows: () => {} }, nodes: new Map(), impacts: new Map(), hitStops: new Map(), skills: { fx: { watch() {}, contact() {} } },
      materials: { slashFx: new StandardMaterial("slash", scene) }, battle: { blend: new Blend(), corrections: [] },
    } as unknown as ArenaScene;
    const drawn = visual.spawn(ctx, world, e);
    for (const beat of beats) {
      Object.assign(enemy, { state: beat.state, stateTime: 0, duration: beat.duration ?? beat.time });
      if (beat.react) react(ctx, e, ...beat.react);
      for (let i = 0; i < beat.time * PER_SEC; i++) {
        if (beat.swing) {
          const clock = i * DT / FIXED_DT;
          beat.swing.step = Math.floor(clock);
          wielder.swing = beat.swing.step < beat.swing.endAt ? beat.swing : null;
          if (!wielder.swing) enemy.state = "weaponRecover";
        } else wielder.swing = null;
        visual.frame(drawn, world, e, DT);
        noteKobold(worst, drawn.drawing, `${beat.what} ${(i * DT).toFixed(2)}s`);
        enemy.stateTime += DT;
      }
    }
    scene.dispose();
  }

  for (const [visual, weapon] of KOBOLDS) {
    test(`${weapon}: its block held and hit, stunned and staggered, and from every swing into them`, () => {
      const worst = newWorst();
      run(visual, weapon, [
        { what: "guard, then block", time: 1.2, state: "approach" },
        { what: "pushed on its block", time: 0.4, state: "approach", react: ["pushed", 0.3] },
        { what: "perfect block", time: 0.3, state: "approach", react: ["perfect", 0.22] },
        { what: "block held", time: 2.6, state: "approach" },
        { what: "stunned", time: 1.5, state: "stunned" },
        { what: "staggered", time: 0.5, state: "staggered" },
        { what: "back on guard", time: 0.5, state: "approach" },
      ], worst);
      for (const way of WAYS) {
        for (const attack of ["light", "heavy"] as const) {
          const sw = swingAt(attack, way, 0), live = sw.liveAt * FIXED_DT;
          run(visual, weapon, [
            { what: `${attack} ${way}`, time: live, state: "weapon", swing: sw },
            { what: `staggered from ${attack} ${way}`, time: 0.5, state: "staggered" },
            { what: "back on guard", time: 0.4, state: "approach" },
          ], worst);
          run(visual, weapon, [
            { what: `${attack} ${way}, parried`, time: live + 2 * FIXED_DT, state: "weapon",
              swing: swingAt(attack, way, 0) },
            { what: `parrying after ${attack} ${way}`, time: 0.3, state: "approach", react: ["parry", 0.22] },
          ], worst);
        }
      }
      within(worst, `the Kobold with a ${weapon}`);
    });
  }
});
