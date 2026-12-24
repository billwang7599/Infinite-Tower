import { Body, clamp, damp, dampFactor, Fighter, Player, smoothstep, wrapAngle, type Vec3 } from "@infinite-tower/shared";
import type { Entity } from "@infinite-tower/shared";
import type { Fight } from "@infinite-tower/shared/fight";
import { LocalPlayer } from "../components.js";
import { floorReach, orbitBack, PITCH, turnBy } from "../orbit.js";
import type { BattleContext } from "./context.js";
import { lockYaw } from "./lock.js";
import { SIDESTEP, sidestepNeed } from "./sidestep.js";
import { GIANT_HEIGHT_M, giantFraming } from "./giantView.js";
import { keepInFrame } from "./inFrame.js";
import { besideLook } from "./besideLook.js";
import { easeFov, heldReach, WALL_AIM, wallAimFov, wallAimWay } from "./wallAim.js";
import { foeOutline } from "./foeShape.js";
import { capViewEased, downOf, STEEP_CAP } from "./steepCap.js";
import { easeLook, newSteepEase } from "./steepEase.js";
import { fallen, followDeath, newDeathView } from "./deathView.js";
/** The steepest the fight's view looks down (radians), aiming aside (steepCap.ts). */
export const STEEPEST_LOOK_RAD = STEEP_CAP.mostDownRad;
import {
  besideEye, blendRound, EDGE_FRAMING, followEye, followFoe, followFov, followLook, newWallEdge, wallEdgeShare,
} from "./wallEdge.js";

/** Tilted under, the eye stays this far above the floor under your feet. */
export const FLOOR_MARGIN_M = 0.25;
/** How quickly the followed point catches up with the player (see dampFactor). */
const FOLLOW_RATE = 12;
/**
 * The camera stays this far inside the arena's wall; coming in at a turn it may cut into that margin for a few frames,
 * but never nearer the wall than `WALL_CLEAR_M` (the ring of stones stands well outside the wall).
 */
const WALL_MARGIN = 0.4;
const WALL_CLEAR_M = 0.15;
/** Locked: how quickly the camera swings round behind the player to the target, and tilts to its pitch. */
const LOCK_TURN_RATE = 12;
/**
 * Circling the lock, the turn's damping trails the foe's way round by its rate over the turn rate, which carries the foe
 * in behind your head circling right: the turn leads by that lag. The way's rate is smoothed at `rate` (see dampFactor)
 * but drops at `stopRate`, so stopping doesn't carry the view on past the foe;
 * a frame's change past the turn cap is a jump (a new lock, a dodge through the foe), never a circle, and leads nothing.
 */
const CIRCLE_LEAD = { rate: 10, stopRate: 60, mostRad: 25 * (Math.PI / 180) } as const;
/** How quickly the camera eases between framings: locking on or off (see dampFactor). */
const VIEW_EASE_RATE = 6;
/** cam.fade: how near (on the ground) the line from the eye to the target your fighter goes see-through. */
const FADE_RADIUS_M = 0.45;
/** Your eyes over your body's middle (m). */
const EYE_HEIGHT_M = 0.5;
/** Locked, the foe this near (on the ground) takes all of nearSideM, from `noneM` none. */
const NEAR_FOE = { fullM: 2, noneM: 5 } as const;
/** Locked, the foe this near (on the ground) takes all of nearTurnRad, from `noneM` none: within a sword fight's reach. */
export const PRESSED_FOE = { fullM: 1.5, noneM: 3.2 } as const;
/** How much of nearTurnRad a locked foe this far off (on the ground) takes. */
export const pressedShare = (reachM: number): number => 1 - smoothstep(PRESSED_FOE.fullM, PRESSED_FOE.noneM, reachM);
/** Your head's top and shoulders over your feet (m), the shoulders this far each side: kept on the frame (inFrame.ts). */
const SELF_FRAMED = { headM: 1.4, shouldersM: 1.1, shoulderM: 0.22, hipsM: 0.7, fullShare: 0.25, easeTime: 0.5 } as const;
/** Drawing a bow or chanting, the view eases into its aim framing over this long (and back out), smoothstepped. */
const AIM_BLEND_TIME = 0.25;
/**
 * Backed to the wall (the share of the view's distance it takes away): the lift over your head starts at `from` and
 * is whole at 1; it eases at `rate` (see dampFactor), but never lags under the share from `mustFrom`, so a quick back
 * step can't bring the eye into your head before it has risen. The look point rises `lookShare` as much, so the view
 * tilts down over your head but keeps the far side in view, not just the floor at your feet.
 */
const WALL_LIFT = { from: 0, mustFrom: 0.9, rate: 30, lookShare: 0.5 } as const;
/**
 * The most the camera may swing in a second, so a big change of where the lock points (a dodge through the foe, the
 * lock moving on after a kill) eases round instead of whipping; both are well above circling a foe at a full run. The
 * turn is capped both as an angle and as how far it carries the eye round you. Backed to the wall, the eye comes in
 * quickly, over a few frames rather than one (but at once past WALL_CLEAR_M, never out among the stones), and lets back
 * out at most `wallLetOutMPerSec`, so it doesn't pump in and out.
 */
export const CAMERA_SWING = {
  maxTurnRadPerSec: 420 * (Math.PI / 180), maxEyeSwingMPerSec: 18, wallLetOutMPerSec: 4,
  /** Backed to the wall, the eye comes in at `wallPullInRate` (see dampFactor), at most `wallPullInMPerSec`. */
  wallPullInRate: 25, wallPullInMPerSec: 15,
  /** A turn speeds up at most this much a second (it slows at once): a big one (letting go of an aim) sets off gently. */
  maxTurnAccelRadPerSec2: 3500 * (Math.PI / 180),
} as const;

/** What a view's aim framing may change: shooter-style, further out over the shoulder and looking straight ahead. */
export type AimFraming = Pick<CameraTuning, "distanceM" | "orbitHeightM" | "sideM" | "lookSideShare" | "fovRad">;
const AIM_KEYS = ["distanceM", "orbitHeightM", "sideM", "lookSideShare", "fovRad"] as const;

export interface CameraTuning {
  /** Behind the player, unless the arena's edge pulls it in (never into your head: it rises over it, overYourHead). */
  distanceM: number;
  /** The share of the follow's lag kept: 1 trails the body as the smoothed point does, 0 stays on it. */
  trailShare: number;
  /** Above the player's center: where the camera orbits from, and where it looks. */
  orbitHeightM: number;
  lookHeightM: number;
  lockPitchRad: number;
  /** Locked: the camera looks this share of the way from the player to the target, at most lockLookMaxM. */
  lockLookShare: number;
  lockLookMaxM: number;
  sideM: number;
  /** Locked with the foe near (NEAR_FOE), the eye slides this much further out its side: your head won't hide it. */
  nearSideM: number;
  /**
   * Locked with the foe pressed against you (PRESSED_FOE), the view turns this far left of it (radians), round behind
   * your other shoulder, so the foe stands beyond your right shoulder instead of behind your head.
   */
  nearTurnRad: number;
  /**
   * The share of the eye's side offset the look point keeps: 1 looks parallel to your way, 0 aims at the line through
   * you (and the target), so the eye just off your shoulder turns in and you stand near the middle, the foe past you.
   */
  lookSideShare: number;
  /** The look point goes this far ahead along the view, so an eye pulled right in over you still looks somewhere. */
  lookAheadM: number;
  fovRad: number;
  minPitchRad: number;
  maxPitchRad: number;
  fade: boolean;
  /** Other fighters (never the locked foe) standing in the view's way go see-through (visuals/battle/occlusion.ts). */
  fadeOthers: boolean;
  /** Aiming (a drawn bow, a chant), the view eases into this framing, so you don't hide the crosshair; null keeps it. */
  aim: AimFraming | null;
  /**
   * Backed to the wall, as it pulls the eye in, the eye rises this far up over your head and looks down past it at the
   * target instead of coming in along its line (0: it comes in, over your head at the last).
   */
  wallLiftM: number;
  /** Locked, the eye steps out to your right when the foe would go in behind your head (sidestep.ts). */
  sidestep: boolean;
}

const DEG = Math.PI / 180;

// Over the left shoulder, For Honor style, as the sprite's guard holds the blade up on its right.
const SHOULDER: CameraTuning = {
  distanceM: 5.5, orbitHeightM: 1.5, lookHeightM: 1.3, lockPitchRad: 14 * DEG, lockLookShare: 0.35, lockLookMaxM: 3,
  sideM: -1.1, nearSideM: 0, nearTurnRad: 0, lookSideShare: 1, lookAheadM: 0, fovRad: 0.9, minPitchRad: -PITCH.belowRad, maxPitchRad: PITCH.aboveRad,
  fade: false, fadeOthers: false, trailShare: 1, aim: null, wallLiftM: 0, sidestep: false,
};

// The fight's view, For Honor's framing: close behind you at head height, tilted a little down, the eye just off your
// right shoulder but aimed at the line through you to the foe, so you stand near the middle, nudged left, and the
// locked foe stands past your shoulder, right of you. Wide enough to see the others in a group fight.
const CLOSE = {
  distanceM: 2.1, orbitHeightM: 0.7, lookHeightM: 0.75, lockPitchRad: 10 * DEG, lockLookShare: 0.4, lockLookMaxM: 3,
  sideM: 0.65, nearSideM: 0.3, lookSideShare: 0, fovRad: 70 * DEG,
  // Within a sword fight's reach (PRESSED_FOE) the line from the eye to the foe, its hands and blade would pass through
  // your head: the view turns round you, so the foe stands clear past your shoulder and your head needn't fade.
  nearTurnRad: 30 * DEG,
  // Ahead of your middle, so a view the wall pulls right in over you still looks somewhere.
  lookAheadM: 1,
  // Up close the follow's lag swings you across the frame in a dodge (12 m/s): keep only a little of it.
  trailShare: 0.25,
  // Aiming, a shooter's framing: the eye further out over your right shoulder and a little nearer, looking straight
  // ahead past you, so the crosshair (the frame's middle) and the target are clear of your head and back, and the
  // bow in your left hand stays in view beside you; a little narrower, to aim by.
  aim: { distanceM: 1.75, orbitHeightM: 0.6, sideM: 0.95, lookSideShare: 1, fovRad: 60 * DEG },
  // This close, a fighter beside you or between you and the lens fills a third of the frame: it goes see-through.
  fadeOthers: true,
  // Backed to the wall, the eye cranes up over your head, looking down past it at the foe, not into your head.
  wallLiftM: 1.2,
  // A wolf darting in round you outruns the turn: the eye steps out instead, keeping it beyond your shoulder.
  sidestep: true,
};

/** The fight's one view, and the far shoulder view a dev preset can try against it. */
export const CAMERA_VIEWS: Record<"close" | "shoulder", CameraTuning> = { close: { ...SHOULDER, ...CLOSE }, shoulder: SHOULDER };

// Dev-only (`?cam=<name>`): another view in place of the fight's own, to try against it.
export const CAMERA_PRESETS = {
  close: CLOSE,
  shoulder: SHOULDER,
  high: { distanceM: 9, lookHeightM: 1, lockPitchRad: 40 * DEG, lockLookShare: 0.45 },
  both: { distanceM: 9, lockPitchRad: 26 * DEG, lockLookShare: 0.5, lockLookMaxM: 20, fovRad: 60 * DEG },
} satisfies Record<string, Partial<CameraTuning>>;

const FLAGS: [string, keyof CameraTuning, number][] = [
  ["cam.dist", "distanceM", 1], ["cam.height", "orbitHeightM", 1], ["cam.lookheight", "lookHeightM", 1],
  ["cam.pitch", "lockPitchRad", DEG], ["cam.look", "lockLookShare", 1], ["cam.lookmax", "lockLookMaxM", 1],
  ["cam.side", "sideM", 1], ["cam.nearside", "nearSideM", 1], ["cam.nearturn", "nearTurnRad", DEG], ["cam.lookside", "lookSideShare", 1],
  ["cam.fov", "fovRad", DEG], ["cam.walllift", "wallLiftM", 1],
];

/** The fight's close view, unless a dev `?cam=` preset overrides it; number flags apply over either. */
export function cameraTuning(search: string): CameraTuning {
  const params = new URLSearchParams(search), name = params.get("cam") ?? "";
  const preset = Object.hasOwn(CAMERA_PRESETS, name) ? CAMERA_PRESETS[name as keyof typeof CAMERA_PRESETS] : CLOSE;
  const tuning: CameraTuning = { ...SHOULDER, ...preset };
  for (const [flag, key, scale] of FLAGS) {
    const raw = params.get(flag), value = Number(raw);
    if (raw && Number.isFinite(value)) (tuning[key] as number) = value * scale;
  }
  if (params.has("cam.fade")) tuning.fade = true;
  return tuning;
}

/** A fighter is its feet and height; it blocks when it hides any of the target's height, seen from the eye. */
export function blocksView(eye: Vec3, me: Vec3, meHeightM: number, target: Vec3, targetHeightM: number): boolean {
  const lx = target.x - eye.x, lz = target.z - eye.z, mx = me.x - eye.x, mz = me.z - eye.z;
  const t = (mx * lx + mz * lz) / Math.max(1e-6, lx * lx + lz * lz);
  if (t <= 0 || t >= 1 || Math.hypot(mx - lx * t, mz - lz * t) >= FADE_RADIUS_M) return false;
  const lineY = (y: number) => eye.y + (y - eye.y) * t;
  return lineY(target.y) <= me.y + meHeightM && lineY(target.y + targetHeightM) >= me.y;
}

const EASED = [
  "distanceM", "orbitHeightM", "lookHeightM", "lockPitchRad", "lockLookShare", "lockLookMaxM", "sideM", "nearSideM",
  "nearTurnRad",
  "lookSideShare", "lookAheadM",
  "fovRad", "minPitchRad", "maxPitchRad", "trailShare", "wallLiftM",
] as const;

/**
 * The turn (radians, left) that puts the crosshair, straight ahead of an eye `framing.sideM` out over your right
 * shoulder, on a target: what the aim framing's sideways shift would otherwise take off it. Turned left by θ, the
 * target's offset to your right is tx·cosθ + tz·sinθ; it must equal the eye's.
 */
/** Past this share of the eye's side offset over a target's distance, the crosshair stops coming onto it. */
const CROSSHAIR_SIDE_MOST = 0.7;
/**
 * Aiming with the locked foe pressed against you, the eye comes in toward your shoulder so its side offset is at most
 * this share of the foe's distance: under CROSSHAIR_SIDE_MOST, so the crosshair still reaches the foe.
 */
const AIM_SIDE_PER_REACH = 0.6;

/** The aim framing for a locked foe this far off (null: none), its eye brought in over your shoulder when it's near. */
function closeAim(framing: AimFraming, reach: number | null): AimFraming {
  const sideM = reach === null ? framing.sideM : Math.min(framing.sideM, AIM_SIDE_PER_REACH * reach);
  return sideM === framing.sideM ? framing : { ...framing, sideM };
}

/**
 * The yaw that puts the crosshair, straight ahead of an eye `framing.sideM` out over your right shoulder, on a target
 * (whatever the yaw now). Nearer than about one and a half side offsets it would swing ever faster (and nearer than
 * one, no yaw does), so there it turns only as far as the capped share: the target sits a little left of the
 * crosshair, and the view still turns with it, smoothly.
 */
function crosshairYaw(me: Vec3, target: Vec3, framing: AimFraming): number | null {
  const dx = target.x - me.x, dz = target.z - me.z, reach = Math.hypot(dx, dz);
  if (reach < 1e-6) return null;
  return Math.atan2(dx, dz) - Math.asin(Math.min(CROSSHAIR_SIDE_MOST, framing.sideM / reach));
}

function parallaxTo(me: Vec3, target: Vec3, yaw: number, framing: AimFraming): number {
  const dx = target.x - me.x, dz = target.z - me.z;
  const tx = dx * Math.cos(yaw) - dz * Math.sin(yaw), tz = dx * Math.sin(yaw) + dz * Math.cos(yaw);
  const reach = Math.hypot(tx, tz);
  if (tz <= 0 || reach <= framing.sideM) return 0;
  return Math.asin(framing.sideM / reach) - Math.atan2(tx, tz);
}

/** The most a locked view may turn in a frame (radians): the angle cap, or less where the eye orbits far out. */
function turnMost(tuning: CameraTuning, nearShare: number, dt: number): number {
  const orbitM = Math.hypot(tuning.distanceM, tuning.sideM + tuning.nearSideM * nearShare);
  return dt * Math.min(CAMERA_SWING.maxTurnRadPerSec, CAMERA_SWING.maxEyeSwingMPerSec / Math.max(1e-3, orbitM));
}

/** A turn of `step` this frame, slowed to speed up from last frame's `speed` no faster than the cap; slowing is free. */
function rampedTurn(step: number, speed: number, dt: number): number {
  const most = Math.abs(speed) * dt * (Math.sign(speed) === Math.sign(step) ? 1 : 0) + CAMERA_SWING.maxTurnAccelRadPerSec2 * dt * dt;
  return clamp(step, -most, most);
}

/** How fast the way to the lock turned this frame (radians a second): 0 across a jump no circling makes. */
function circlingRate(toFoe: number | null, last: number | null, dt: number): number {
  if (toFoe === null || last === null || dt <= 0) return 0;
  const step = wrapAngle(toFoe - last);
  return Math.abs(step) > CAMERA_SWING.maxTurnRadPerSec * dt ? 0 : step / dt;
}

/** The unit way from `a` to `b`. */
function unitTo(a: Vec3, b: Vec3): Vec3 {
  const x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, n = Math.max(1e-9, Math.hypot(x, y, z));
  return { x: x / n, y: y / n, z: z / n };
}

/** The unit way `share` of the way along the arc from `a` to `b`. */
function slerp(a: Vec3, b: Vec3, share: number): Vec3 {
  const angle = Math.acos(clamp(a.x * b.x + a.y * b.y + a.z * b.z, -1, 1));
  if (angle < 1e-6) return b;
  const sa = Math.sin(angle), ka = Math.sin((1 - share) * angle) / sa, kb = Math.sin(share * angle) / sa;
  const x = a.x * ka + b.x * kb, y = a.y * ka + b.y * kb, z = a.z * ka + b.z * kb, n = Math.max(1e-9, Math.hypot(x, y, z));
  return { x: x / n, y: y / n, z: z / n };
}

/** The tilt (radians, up) the aim's look has at `pitch`, as the view behind you sets it (the look point's height below). */
function aimTilt(t: CameraTuning, pitch: number): number {
  const backY = Math.sin(pitch), flat = Math.cos(pitch), reach = t.distanceM + t.lookAheadM;
  const drop = t.orbitHeightM - t.lookHeightM + backY * reach;
  return -Math.atan2(drop, Math.hypot(reach * flat, t.sideM * (1 - t.lookSideShare)));
}

/** Your head's top, shoulders and hips, to keep on the frame aiming at the wall (your shoulders square to the foe). */
function selfPoints(me: Vec3, floorY: number, foe: Vec3): Vec3[] {
  const tx = foe.x - me.x, tz = foe.z - me.z, tl = Math.hypot(tx, tz) || 1;
  const rx = (tz / tl) * SELF_FRAMED.shoulderM, rz = (-tx / tl) * SELF_FRAMED.shoulderM, y = floorY + SELF_FRAMED.shouldersM;
  return [
    { x: me.x, y: floorY + SELF_FRAMED.headM + 0.1, z: me.z }, { x: me.x - rx, y, z: me.z - rz }, { x: me.x + rx, y, z: me.z + rz },
    { x: me.x, y: floorY + SELF_FRAMED.hipsM, z: me.z },
  ];
}

/**
 * Never in your head: an eye that comes in over you (pinned to the wall, swinging round you from one side to the other)
 * rises over a dome round your head, `heightM` over your eyes right over you, none from `reachM` out (flat), smoothly,
 * so it stays about a metre from your eyes and rises no faster than it moves.
 */
const OVER_HEAD = { heightM: 1.1, reachM: 1.5 } as const;
function overYourHead(eye: Vec3, me: Vec3): void {
  const flat = Math.hypot(eye.x - me.x, eye.z - me.z);
  if (flat >= OVER_HEAD.reachM) return;
  const least = me.y + EYE_HEIGHT_M + OVER_HEAD.heightM * (1 - smoothstep(0, OVER_HEAD.reachM, flat));
  if (eye.y < least) eye.y = least;
}

/** yaw, pitch: radians (orbitBack). */
export interface ArenaView { yaw: number; pitch: number; fovRad: number; eye: Vec3; at: Vec3 }

export function arenaCamera(ctx: BattleContext, ownView: CameraTuning): (fight: Fight, dt: number) => void {
  const focus = { x: 0, y: 0, z: 0 }, follow = { x: 0, y: 0, z: 0 }, lookShift = { x: 0, z: 0 };
  /** The share of nearSideM taken, eased as the lock's look is. */
  let nearShare = 0;
  /** How far into the aim framing (0 to 1, before smoothstepping), and the framing being eased out of. */
  let aimTime = 0, aimFraming: AimFraming | null = null;
  /** Drawn on the locked foe, the yaw turns this much (left) as the framing eases in, so the crosshair stays on it. */
  let aimParallax = 0, wasAiming = false;
  /** Aiming at the lock, the yaw that last put the crosshair on it: as the foe moves, the yaw follows by as much. */
  let lockAimYaw: number | null = null;
  /** How far off (flat) the locked foe last stood: null with none yet. */
  let lockReach: number | null = null;
  /** Last frame's share of the side offset the wall left the eye (1 in the open): aiming turns only for what's left. */
  let wallSideShare = 1;
  /** How far up over your head the wall has the eye (0 to 1, before wallLiftM). */
  let liftShare = 0;
  /** Backed to the wall with a foe locked, how far the eye has stepped out beside you (wallEdge.ts). */
  const wallEdge = newWallEdge(), steepEase = newSteepEase();
  /** How much of the view's distance the wall has taken: it takes more at once, but gives it back at a capped pace. */
  let wallTakenM = 0;
  /** Circling: how fast (smoothed, radians a second, left) the way to the locked foe turns, and last frame's way. */
  let circleRate = 0, lastToFoe: number | null = null, lastLock: Entity | null = null;
  /** How fast the locked view turned last frame (radians a second, left): it may only speed up so fast. */
  let turnSpeed = 0;
  /** How far right the eye has stepped (m), the look with it, to keep the locked foe clear of your head. */
  let sidestepM = 0;
  /** How far the locked view trails its goal, lead included, the way that brings the foe in behind your head (radians, right). */
  let turnLag = 0;
  /** How far the keep-in-frame look is back after an aim (0 to 1, before smoothstepping). */
  let framedTime = 0;
  /** Last frame's room behind you before the wall (m). */
  let roomBehindM = Infinity;
  /** Aiming at the wall: the locked foe's distance the eye beside you goes by, and the width it eases to (wallAim.ts). */
  let aimReachM: number | null = null, aimFov: number | null = null;
  /** The width the steep cap left last frame: it changes at a capped pace (steepCap.ts). */
  let cappedFov: number | null = null;
  const eased = { ...ownView }, tuning = { ...eased };
  /** Fallen, the view of your body (deathView.ts), and what was shown last frame, for it to set off from. */
  const death = newDeathView(), shown = { eye: { ...ctx.view.eye }, at: { ...ctx.view.at }, fovRad: ctx.view.fovRad };
  /** On a new fight, the camera jumps to the player instead of gliding over from where the last fight ended. */
  let followed: Fight | null = null;

  return (fight, dt) => {
    const view = ctx.view, world = fight.world, fightView = giantFraming(ownView, world, ctx.lock);
    const drag = ctx.actions.lookDelta();
    const row = world.first(LocalPlayer, Body);
    if (!row) return;
    const p = ctx.blend.pos(world, row[0]), lock = ctx.lock;

    // Follow a smoothed point on the player; freed, rotation itself is not smoothed (aiming must feel direct).
    const locked = lock !== null && ctx.freeCamera === null && world.has(lock, Body);
    const target = locked ? ctx.blend.pos(world, lock) : null;
    const fresh = fight !== followed;
    if (fresh) {
      Object.assign(focus, p);
      lookShift.x = lookShift.z = 0;
      nearShare = 0;
      lockReach = null;
      wallSideShare = 1;
      sidestepM = 0;
      turnLag = 0;
      followed = fight;
    }
    const dodging = world.get(row[0], Player)?.action === "dodge";
    if (fresh) roomBehindM = Infinity;
    for (const key of EASED) {
      eased[key] = fresh ? fightView[key] : damp(eased[key], fightView[key], VIEW_EASE_RATE, dt);
    }
    // Aiming eases in on its own quicker clock, from wherever the view is, and back out the same way.
    const aiming = ctx.freeCamera === "aim" && fightView.aim !== null;
    const lockAt = lock !== null && world.has(lock, Body) ? ctx.blend.pos(world, lock) : null;
    if (lockAt) lockReach = Math.hypot(lockAt.x - p.x, lockAt.z - p.z);
    if (aiming) aimFraming = fightView.aim;
    const aimNow = aimFraming && closeAim(aimFraming, lockReach);
    // The eye as it truly sits: backed to the wall its side offset shrinks, so turning as if it were out over your
    // shoulder would carry the crosshair off the foe.
    const aimEye = aimNow && (wallSideShare < 1 ? { ...aimNow, sideM: aimNow.sideM * wallSideShare } : aimNow);
    if (aiming && !wasAiming) aimParallax = aimEye && lockAt ? parallaxTo(p, lockAt, view.yaw, aimEye) : 0;
    // Through the draw the crosshair keeps on the locked foe as it moves, while your own turns still aim: only the
    // foe's move turns the view, so a turn off it stays off it.
    const onFoe = aiming && aimEye && lockAt ? crosshairYaw(p, lockAt, aimEye) : null;
    if (wasAiming && onFoe !== null && lockAimYaw !== null) {
      view.yaw = wrapAngle(view.yaw + wrapAngle(onFoe - lockAimYaw));
    }
    lockAimYaw = onFoe;
    wasAiming = aiming;
    const shareBefore = smoothstep(0, 1, aimTime);
    aimTime = fresh ? (aiming ? 1 : 0) : clamp(aimTime + (aiming ? dt : -dt) / AIM_BLEND_TIME, 0, 1);
    Object.assign(tuning, eased);
    const aimShare = smoothstep(0, 1, aimTime);
    if (aiming && aimShare > shareBefore) view.yaw = wrapAngle(view.yaw - aimParallax * (aimShare - shareBefore));
    if (aimNow && aimShare > 0) {
      for (const key of AIM_KEYS) tuning[key] += (aimNow[key] - tuning[key]) * aimShare;
    }
    const k = dampFactor(FOLLOW_RATE, dt);
    focus.x += (p.x - focus.x) * k;
    focus.y += (p.y - focus.y) * k;
    focus.z += (p.z - focus.z) * k;
    const trail = tuning.trailShare;
    Object.assign(follow, {
      x: p.x + (focus.x - p.x) * trail, y: p.y + (focus.y - p.y) * trail, z: p.z + (focus.z - p.z) * trail,
    });

    if (target) {
      const turn = dampFactor(LOCK_TURN_RATE, dt), toFoe = lockYaw(p, target), reach = Math.hypot(target.x - p.x, target.z - p.z);
      const pressed = pressedShare(reach), most = turnMost(tuning, nearShare, dt);
      if (fresh) turnSpeed = 0;
      const rateNow = circlingRate(toFoe, lastToFoe, dt);
      const slowing = Math.abs(rateNow) < Math.abs(circleRate) || Math.sign(rateNow) !== Math.sign(circleRate);
      circleRate = fresh || lock !== lastLock ? 0 : damp(circleRate, rateNow, slowing ? CIRCLE_LEAD.stopRate : CIRCLE_LEAD.rate, dt);
      lastToFoe = toFoe;
      lastLock = lock;
      // The damped turn trails a steady circle by rate·dt/turn a frame: lead by as much, so circling frames as standing.
      const lead = clamp((circleRate * dt) / Math.max(1e-6, turn), -CIRCLE_LEAD.mostRad, CIRCLE_LEAD.mostRad);
      // The close-foe turn is part of the goal, so the turn caps below cover it too.
      const goal = toFoe === null ? null : toFoe - tuning.nearTurnRad * pressed + lead;
      if (goal !== null) {
        const step = rampedTurn(clamp(wrapAngle(goal - view.yaw) * turn, -most, most), turnSpeed, dt);
        // A frame that takes no time (two on one clock tick) turns nothing and keeps the speed: 0 / 0 would be NaN.
        if (dt > 0) turnSpeed = step / dt;
        turnLag = wrapAngle(view.yaw + step - goal);
        view.yaw = wrapAngle(view.yaw + step);
        // The look toward the target turns round with the view, so a big turn doesn't swing it across first.
        const c = Math.cos(step), s = Math.sin(step), { x, z } = lookShift;
        Object.assign(lookShift, { x: x * c + z * s, z: z * c - x * s });
      }
      view.pitch += clamp((tuning.lockPitchRad - view.pitch) * turn, -most, most);
      const tx = target.x - follow.x, tz = target.z - follow.z;
      const share = Math.min(tuning.lockLookShare, tuning.lockLookMaxM / Math.max(1e-3, Math.hypot(tx, tz)));
      const sx = (tx * share - lookShift.x) * turn, sz = (tz * share - lookShift.z) * turn;
      const shifted = Math.hypot(sx, sz), shiftMost = CAMERA_SWING.maxEyeSwingMPerSec * dt;
      const keep = shifted > shiftMost ? shiftMost / shifted : 1;
      lookShift.x += sx * keep;
      lookShift.z += sz * keep;
      const near = 1 - smoothstep(NEAR_FOE.fullM, NEAR_FOE.noneM, reach);
      nearShare += (near - nearShare) * turn;
    } else {
      turnSpeed = 0;
      turnLag = 0;
      circleRate = 0;
      lastToFoe = null;
      const turned = turnBy(ctx.polled, drag, dt, ctx.settings.camera.get().sensitivity);
      view.yaw = wrapAngle(view.yaw + turned.yaw);
      view.pitch += turned.pitch;
      const fade = 1 - dampFactor(LOCK_TURN_RATE, dt);
      lookShift.x *= fade;
      lookShift.z *= fade;
      nearShare *= fade;
    }

    view.pitch = clamp(view.pitch, tuning.minPitchRad, tuning.maxPitchRad);
    const fx = Math.sin(view.yaw), fz = Math.cos(view.yaw), back = orbitBack(view.yaw, view.pitch);
    const sideM = tuning.sideM + tuning.nearSideM * nearShare + sidestepM;
    const oy = follow.y + tuning.orbitHeightM;
    // Pull the camera in so it never leaves the arena (the standing stones round it would block the view), along its
    // own line so it never tilts; its side offset shrinks with it, so pinned to the wall it comes in over your
    // shoulder (lifted over your head, and the view beside you takes over) rather than out beside you into the stones.
    // Brought in to d of the distance the eye sits at follow + d·u, flat, u = back + right·sideM/distance: the largest
    // such d inside a circle of `reach` solves |o + d·u|² = reach².
    const flat = Math.hypot(back.x, back.z), sidePer = tuning.distanceM > 0 ? sideM / tuning.distanceM : 0;
    const ux = back.x + fz * sidePer, uz = back.z - fx * sidePer, uu = ux * ux + uz * uz;
    const roomAt = (reach: number) => {
      if (uu < 1e-9) return Infinity;
      const b = follow.x * ux + follow.z * uz, c = follow.x * follow.x + follow.z * follow.z - reach * reach;
      return Math.max(0, (-b + Math.sqrt(Math.max(0, b * b - uu * c))) / uu);
    };
    // Where the eye goes stays clear of the margin also from the side offset's foot (out over your shoulder) straight
    // back, a stricter bound that leaves no room to let out and then come back in as the view swings along the wall.
    const footRoom = (x: number, z: number, reach: number) => {
      const b = flat > 0 ? -(x * back.x + z * back.z) / flat : 0;
      return (b + Math.sqrt(Math.max(0, b * b - (x * x + z * z) + reach * reach))) / Math.max(0.05, flat);
    };
    const marginM = fight.arena.radius - WALL_MARGIN;
    roomBehindM = Math.min(roomAt(marginM), footRoom(follow.x, follow.z, marginM),
      footRoom(follow.x + fz * sideM, follow.z - fx * sideM, marginM));
    // The margin's room is where the eye goes; the clear room is the most it may have while it gets there.
    const clearDist = Math.min(roomAt(fight.arena.radius - WALL_CLEAR_M), tuning.distanceM);
    const taken = tuning.distanceM - Math.min(roomBehindM, tuning.distanceM), mustTake = tuning.distanceM - clearDist;
    wallTakenM = fresh ? taken
      : taken >= wallTakenM ? Math.max(mustTake, wallTakenM + Math.min(
        CAMERA_SWING.wallPullInMPerSec * dt, (taken - wallTakenM) * dampFactor(CAMERA_SWING.wallPullInRate, dt)))
      : wallTakenM - Math.min(CAMERA_SWING.wallLetOutMPerSec * dt, (wallTakenM - taken) * dampFactor(VIEW_EASE_RATE, dt));
    const wallDist = clamp(tuning.distanceM - wallTakenM, 0, clearDist);
    const dist = floorReach(oy, back.y, follow.y - row[2].centerHeight, wallDist, FLOOR_MARGIN_M);
    wallSideShare = tuning.distanceM > 0 ? Math.min(1, wallDist / tuning.distanceM) : 1;
    const side = sideM * wallSideShare;
    // The share of the view's distance the wall takes; past WALL_LIFT.from the eye rises over your head instead.
    const squeeze = tuning.distanceM > 0 ? 1 - wallDist / tuning.distanceM : 0;
    const liftGoal = smoothstep(WALL_LIFT.from, 1, squeeze), liftMust = smoothstep(WALL_LIFT.mustFrom, 1, squeeze);
    liftShare = fresh ? liftGoal : Math.max(liftMust, damp(liftShare, liftGoal, WALL_LIFT.rate, dt));
    const ox = follow.x + fz * side, oz = follow.z - fx * side;
    Object.assign(view.eye, { x: ox + back.x * dist, y: oy + back.y * dist, z: oz + back.z * dist });
    // Only a safety net (the room above keeps it in): never out past the wall's clear margin.
    const eyeOut = Math.hypot(view.eye.x, view.eye.z), clearM = fight.arena.radius - WALL_CLEAR_M;
    if (eyeOut > clearM) Object.assign(view.eye, { x: (view.eye.x * clearM) / eyeOut, z: (view.eye.z * clearM) / eyeOut });
    overYourHead(view.eye, p);
    // The tilt is the view's own, from its pitch and framing alone: the look point shifts toward the target and the eye
    // is pulled in by the wall or floor, but at the look's height for that tilt, so walking never tilts the camera.
    // The sidestep moves the look point as far as the eye, so it never turns the view.
    const stepSide = sidestepM * wallSideShare;
    const ahead = tuning.lookAheadM, lookSide = (side - stepSide) * tuning.lookSideShare + stepSide;
    const lx = follow.x + fz * lookSide, lz = follow.z - fx * lookSide;
    const at = { x: lx - back.x * ahead, y: follow.y + tuning.lookHeightM - back.y * ahead, z: lz - back.z * ahead };
    const tunedFlat = Math.hypot((tuning.distanceM + ahead) * flat, tuning.sideM * (1 - tuning.lookSideShare));
    const tunedDrop = oy + back.y * tuning.distanceM - at.y;
    at.x += lookShift.x;
    at.z += lookShift.z;
    if (tunedFlat > 1e-6) at.y = view.eye.y - (tunedDrop / tunedFlat) * Math.hypot(at.x - view.eye.x, at.z - view.eye.z);
    // Lifted by the wall, the eye rises and the look point only partly: it tilts down over your head at the foe.
    // Aiming keeps the lift (the view beside you takes over from it, below) but not its tilt, on the aim's clock, so
    // the crosshair stays where it would be in the open.
    const lift = tuning.wallLiftM * liftShare;
    view.eye.y += lift;
    at.y += lift * (WALL_LIFT.lookShare + (1 - WALL_LIFT.lookShare) * aimShare);
    // Backed to the wall with a foe locked: the eye steps out beside you along the wall and looks across at you both.
    const foeHeightM = lock === null ? 0 : world.get(lock, Fighter)?.heightM ?? 0;
    // Aiming too: it looks down the crosshair from there (wallAim.ts).
    const edgeMay = lockAt !== null && tuning.wallLiftM > 0;
    if (lockAt) aimReachM = heldReach(aimReachM, Math.hypot(lockAt.x - p.x, lockAt.z - p.z), fresh, dt);
    const edgeShare = wallEdgeShare(wallEdge, edgeMay, roomBehindM, fresh, dt);
    let fovRad = tuning.fovRad;
    if (edgeShare > 0 && lockAt) {
      const foeSeen = followFoe(wallEdge, lockAt, fresh, dt), floorY = p.y - row[2].centerHeight;
      const lockBody = world.get(lock!, Body), foeFloorY = foeSeen.y - (lockBody?.centerHeight ?? 0);
      const goal = besideEye(wallEdge, p, foeSeen, lockAt, view.yaw, floorY, marginM, foeHeightM > GIANT_HEIGHT_M,
        { share: aimShare, reachM: aimReachM ?? 0 });
      const eye = followEye(wallEdge, p, foeSeen, goal, marginM, fresh, dt,
        { floorY, foeTopY: foeFloorY + Math.max(EDGE_FRAMING.foeTopM, foeHeightM) });
      // Its outline, and over it an armed foe's blade raised overhead.
      const foeParts = [...foeOutline(world, lock!, foeSeen, foeFloorY, p),
        { x: foeSeen.x, y: foeFloorY + Math.max(EDGE_FRAMING.foeTopM, foeHeightM), z: foeSeen.z }];
      const look = besideLook(eye, p, floorY, foeSeen, foeParts, tuning.fovRad);
      const beside = { at: followLook(wallEdge, eye, look.at, fresh, dt), fovRad: look.fovRad };
      // The aim's own look, from the view behind you, before the eye moves.
      const aimDir = unitTo(view.eye, at);
      // Round you from the eye behind you to the one beside you, not straight across: two on either side of you would
      // blend through your head.
      Object.assign(view.eye, blendRound(p, view.eye, eye, foeSeen, edgeShare, marginM));
      overYourHead(view.eye, p);
      for (const axis of ["x", "y", "z"] as const) at[axis] += (beside.at[axis] - at[axis]) * edgeShare;
      fovRad += (followFov(wallEdge, beside.fovRad, fresh, dt) - fovRad) * edgeShare;
      // Aiming: down the crosshair from the eye beside you, at the foe unless you've turned off it, you fitted in.
      const foeAim = { x: lockAt.x, y: foeFloorY + Math.max(EDGE_FRAMING.foeTopM, foeHeightM) * WALL_AIM.foeAimShare, z: lockAt.z };
      const fit = wallAimFov(view.eye, foeAim, [...selfPoints(p, floorY, lockAt), ...foeParts], tuning.fovRad);
      aimFov = easeFov(aimFov, fit, fresh || aimShare === 0, dt);
      if (aimShare > 0 && aimEye) {
        const refYaw = crosshairYaw(p, lockAt, aimEye) ?? Math.atan2(aimDir.x, aimDir.z);
        const way = wallAimWay(view.eye, aimDir, foeAim, refYaw, aimTilt(tuning, tuning.lockPitchRad), edgeShare);
        const was = unitTo(view.eye, at), reachM = Math.max(1, Math.hypot(at.x - view.eye.x, at.y - view.eye.y, at.z - view.eye.z));
        const blended = slerp(was, way, aimShare);
        Object.assign(at, { x: view.eye.x + blended.x * reachM, y: view.eye.y + blended.y * reachM, z: view.eye.z + blended.z * reachM });
        fovRad += (tuning.fovRad + (aimFov - tuning.fovRad) * edgeShare - fovRad) * aimShare;
      }
    } else aimFov = null;
    // Backed to the arena's edge, whatever the framing (beside you, craned over you, blending between), your head and
    // shoulders stay on the frame, and the foe where it fits: locked and not aiming (the crosshair is the aim's), all of
    // it once the beside view or the lift is `fullShare` in, eased in and out with them and the aim. Out in the open the
    // framing keeps them in on its own.
    // Let go of an aim, it comes back on a slower clock than the aim's own, so the look never snaps.
    const unaimed = aimShare > 0 ? 0 : 1;
    const framedMost = dt / SELF_FRAMED.easeTime;
    framedTime = fresh ? unaimed : framedTime + clamp(unaimed - framedTime, -framedMost, framedMost);
    const framedShare = tuning.wallLiftM > 0
      ? smoothstep(0, 1, framedTime) * smoothstep(0, SELF_FRAMED.fullShare, Math.max(edgeShare, liftShare)) : 0;
    if (lockAt && framedShare > 0) {
      // Your shoulders square to the foe, as you stand locked on.
      const floorY = p.y - row[2].centerHeight, y = floorY + SELF_FRAMED.shouldersM;
      const tx = lockAt.x - p.x, tz = lockAt.z - p.z, tl = Math.hypot(tx, tz) || 1;
      const rx = (tz / tl) * SELF_FRAMED.shoulderM, rz = (-tx / tl) * SELF_FRAMED.shoulderM;
      const mine = [
        { x: p.x, y: floorY + SELF_FRAMED.headM, z: p.z },
        { x: p.x - rx, y, z: p.z - rz }, { x: p.x + rx, y, z: p.z + rz },
      ];
      const foeFloorY = lockAt.y - (world.get(lock!, Body)?.centerHeight ?? 0);
      const theirs = foeOutline(world, lock!, lockAt, foeFloorY, p);
      const kept = keepInFrame(view.eye, at, fovRad, mine, theirs);
      for (const axis of ["x", "y", "z"] as const) at[axis] += (kept[axis] - at[axis]) * framedShare;
    }
    // Never near straight down, whatever the framing asked for (the eye swinging over you at the wall): unaimed, the look
    // tilts down at most STEEPEST_LOOK_RAD, its way round kept, unless that would lose you or the foe; aiming, the
    // crosshair's own tilt stands (the cap blended out on the aim's clock).
    const framed = { ...at }, framedFov = fovRad, framedDown = downOf(view.eye, at);
    const floorY = p.y - row[2].centerHeight, foeFloorY = lockAt ? lockAt.y - (world.get(lock!, Body)?.centerHeight ?? 0) : 0;
    const kept = lockAt ? [...selfPoints(p, floorY, lockAt), ...foeOutline(world, lock!, lockAt, foeFloorY, p)] : [];
    // Only what the framing has on the frame counts (capView): what it had lost, the cap needn't bring back.
    if (lockAt && aimShare < 1) fovRad = capViewEased(view.eye, at, fovRad, kept, fresh ? null : cappedFov, dt);
    // Looking steeply down, it turns at a capped pace (steepEase.ts).
    easeLook(steepEase, view.eye, at, fovRad, kept, lockAt ? framedDown : 0, fresh, dt);
    cappedFov = fovRad;
    for (const axis of ["x", "y", "z"] as const) at[axis] += (framed[axis] - at[axis]) * aimShare;
    fovRad += (framedFov - fovRad) * aimShare;
    Object.assign(view.at, at);
    view.fovRad = fovRad;
    const shoulderEye = { ...view.eye };
    followDeath(death, view, shown, {
      world, blend: ctx.blend, me: row[0], lock, arenaRadiusM: fight.arena.radius,
      down: ownView.fadeOthers && ctx.freeCamera === null && fallen(world, row[0]),
      calm: ctx.settings.camera.get().calmFx, fresh, dt,
    });
    Object.assign(shown, { eye: { ...view.eye }, at: { ...view.at }, fovRad: view.fovRad });
    // Next frame's sidestep, from where the foe sits now. A dodge passes the foe by on its own and an aim has its own
    // framing: the step goes back quickly.
    if (aiming || dodging) sidestepM = Math.max(0, sidestepM - SIDESTEP.outMPerSec * dt);
    else {
      const behind = target !== null && fightView.sidestep && turnLag > SIDESTEP.lagFromRad;
      const need = behind ? sidestepNeed(shoulderEye, p, target, view.yaw, sidestepM) : 0;
      sidestepM = need > sidestepM ? Math.min(need, sidestepM + SIDESTEP.outMPerSec * dt) : damp(sidestepM, need, SIDESTEP.backRate, dt);
    }
  };
}
