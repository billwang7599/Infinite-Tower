import { Body, Enemy, Fighter, Health, wrapAngle, type EnemyId, type Entity, type Vec3, type World } from "@infinite-tower/shared";
import { LocalPlayer } from "../components.js";
import type { ArenaView } from "./camera.js";
import type { Blend } from "./context.js";
import { choosePerch, fallenSeen, fovFor, hiddenShare, perchCost, perchEye, perchFault, standingSpots, type Perch, type Standing } from "./deathFraming.js";
import { lyingMiddle, lyingOf, lyingSpots, type Lying } from "./fallenBody.js";
import { GIANT_HEIGHT_M } from "./giantView.js";
import { keepInFrame } from "./inFrame.js";

/**
 * Fallen, the fight's view lets go of the shoulder and settles: up and back to a steady look at your body, the killer
 * in the picture and nobody standing in the way (deathFraming.ts picks where). It moves only as a damped spring from
 * where the view was, so nothing snaps; once there it holds still, and picks a new side only if someone comes to stand
 * in the way or the killer leaves the picture. Drawing only: how long death lasts and when you may leave are the fight's.
 */
export const DEATH_VIEW = {
  /** About how long it takes to settle, and with "Reduce flashes and shake" on (s). */
  settleTime: 0.75, calmSettleTime: 1.1,
  /** Round the body the eye never swings faster than this, (nearer than
   * `swingFromM`, as from there), nor comes in, out or up faster than `moveMPerSec`. */
  swingMPerSec: 9, swingFromM: 3, moveMPerSec: 5, lookMPerSec: 3,
  /** A side already picked is kept till its fault (deathFraming.ts: the body hidden, the killer off the picture) is
   * over this and a new one is better by `betterBy`. */
  faultMost: 0.4, betterBy: 0.4,
  /** With such a fault, a new side is looked for this often (s). */
  lookAgainTime: 0.2,
  /** Up again (the server saw you live), the shoulder view comes back over this (s). */
  returnTime: 0.35,
  /** Stay inside the arena's wall. */
  wallMarginM: 0.4,
  /** The look sits this share of the way to the killer, at most `lookMostM`. */
  lookShare: 0.4, lookMostM: 1.4, lookUpM: 0.45,
} as const;

interface Spring { at: number; speed: number }
/** One step of a critically damped spring to `goal`, never faster than `most`; settles in about `time`, whatever dt. */
function spring(s: Spring, goal: number, time: number, most: number, dt: number): void {
  const w = 4 / time, far = Math.max(-most / w * 2, Math.min(most / w * 2, s.at - goal)), aim = s.at - far;
  const t = (s.speed + w * far) * dt, e = Math.exp(-w * dt);
  s.speed = (s.speed - w * t) * e;
  s.at = aim + (far + t) * e;
}

const newSpring = (at: number): Spring => ({ at, speed: 0 });

interface Settling {
  /** The middle of the body as it lies, eased: what the view goes round. */
  middle: Vec3;
  perch: Perch;
  /** Until a new side may be looked for (s). */
  wait: number;
  way: Spring; dist: Spring; up: Spring; fov: Spring;
  look: { x: Spring; y: Spring; z: Spring };
}
export interface DeathView { settling: Settling | null; back: number }
export const newDeathView = (): DeathView => ({ settling: null, back: 0 });

/** Whether your fighter is down (or has yielded a spar). */
export const fallen = (world: World, me: Entity): boolean => {
  const health = world.get(me, Health);
  return health !== undefined && health.hp <= health.floor;
};

/** Beasts drawn with their head down on the ground. */
const LOW_HEADED: ReadonlySet<EnemyId> = new Set<EnemyId>(["bog-lurker", "pale-lurker"]);

/** How someone stands, as they're drawn. */
function standingOf(world: World, blend: Blend, e: Entity): Standing {
  const { centerHeight } = world.require(e, Body), { radius: radiusM, heightM } = world.require(e, Fighter);
  const pos = blend.pos(world, e), enemy = world.get(e, Enemy);
  return {
    at: { x: pos.x, y: pos.y - centerHeight, z: pos.z }, yaw: enemy?.yaw ?? 0, radiusM, heightM,
    // A beast's ball is as tall as it's wide; a person's body is taller, and a giant stands on two legs.
    beast: enemy !== undefined && heightM < GIANT_HEIGHT_M && heightM <= 2 * radiusM,
    lowHead: enemy !== undefined && LOW_HEADED.has(enemy.def?.id),
  };
}

/** Your body as it lies (fallenBody.ts). */
const lyingAt = (world: World, blend: Blend, me: Entity): Lying => {
  const pos = blend.pos(world, me);
  return lyingOf(world, me, { x: pos.x, y: pos.y - world.require(me, Body).centerHeight, z: pos.z });
};

/** With you (`me`) down: the alpha to draw `e` at, see-through as far as it hides your body from the eye. */
export const seenOverFallen = (world: World, blend: Blend, eye: Vec3, me: Entity, e: Entity): number =>
  fallenSeen(hiddenShare(eye, lyingAt(world, blend, me), [standingOf(world, blend, e)]));

/** Everyone still up but you, as they stand, and the one to keep in the picture: the lock, or else the nearest. */
function whoStands(world: World, blend: Blend, body: Vec3, lock: Entity | null): { killer: Standing | null; all: Standing[] } {
  let killer: Standing | null = null, nearest = Infinity;
  const all: Standing[] = [];
  for (const [e] of world.query(Body, Fighter)) {
    const health = world.get(e, Health);
    if (world.has(e, LocalPlayer) || (health && health.hp <= health.floor)) continue;
    const s = standingOf(world, blend, e);
    all.push(s);
    const off = e === lock ? -1 : Math.hypot(s.at.x - body.x, s.at.z - body.z);
    if (off < nearest) [killer, nearest] = [s, off];
  }
  return { killer, all };
}

/** Where the settled view from `eye` looks: at the body, leaning to the killer, turned to keep both on the picture. */
function lookFrom(eye: Vec3, lying: Lying, killer: Standing | null): Vec3 {
  const v = DEATH_VIEW, body = lyingMiddle(lying), dx = killer ? killer.at.x - body.x : 0, dz = killer ? killer.at.z - body.z : 0;
  const share = Math.min(v.lookShare, v.lookMostM / Math.max(1e-3, Math.hypot(dx, dz)));
  const at = { x: body.x + dx * share, y: body.y + v.lookUpM, z: body.z + dz * share };
  return keepInFrame(eye, at, fovFor(killer), lyingSpots(lying).map((s) => s.at), killer ? standingSpots(killer, lying.at) : []);
}

export interface DeathFrame {
  world: World; blend: Blend; me: Entity; lock: Entity | null; arenaRadiusM: number;
  /** Down, and not looking round on your own. */
  down: boolean;
  calm: boolean; fresh: boolean; dt: number;
}

/**
 * This frame's view (in place) with you down: `view` holds the shoulder view's, and gets the death view's instead.
 * `last` is the one shown last frame, where it starts from; there's none in a fight's first (`fresh`).
 */
export function followDeath(s: DeathView, view: ArenaView, shown: Pick<ArenaView, "eye" | "at" | "fovRad">, f: DeathFrame): void {
  const last = f.fresh ? view : shown;
  const { world, blend, me, dt } = f, v = DEATH_VIEW;
  if (f.fresh) Object.assign(s, newDeathView());
  s.back = f.down ? 1 : Math.max(0, s.back - dt / v.returnTime);
  if (s.back <= 0) {
    s.settling = null;
    return;
  }
  const lying = lyingAt(world, blend, me), body = lyingMiddle(lying);
  const { killer, all } = whoStands(world, blend, lying.at, f.lock), clearM = f.arenaRadiusM - v.wallMarginM;
  let set = s.settling;
  if (!set) {
    const ex = last.eye.x - body.x, ez = last.eye.z - body.z, way = Math.atan2(ex, ez), reach = Math.hypot(ex, last.eye.y - body.y, ez);
    const lx = last.at.x - last.eye.x, ly = last.at.y - last.eye.y, lz = last.at.z - last.eye.z, k = reach / Math.max(1e-6, Math.hypot(lx, ly, lz));
    set = s.settling = {
      middle: body, perch: choosePerch(lying, killer, all, way, clearM), wait: v.lookAgainTime,
      way: newSpring(way), dist: newSpring(Math.hypot(ex, ez)), up: newSpring(last.eye.y - body.y), fov: newSpring(last.fovRad),
      look: { x: newSpring(last.eye.x + lx * k), y: newSpring(last.eye.y + ly * k), z: newSpring(last.eye.z + lz * k) },
    };
  } else if ((set.wait -= dt) <= 0 && perchFault(set.perch, lying, killer, all) > v.faultMost) {
    set.wait = v.lookAgainTime;
    const next = choosePerch(lying, killer, all, set.way.at, clearM);
    if (perchCost(next, lying, killer, all) + v.betterBy < perchCost(set.perch, lying, killer, all)) set.perch = next;
  }
  const time = f.calm ? v.calmSettleTime : v.settleTime, { perch } = set;
  // The body slides a little as it falls: the view goes along with it, eased by the same springs.
  spring(set.way, set.way.at + wrapAngle(perch.way - set.way.at), time, v.swingMPerSec / Math.max(v.swingFromM, set.dist.at), dt);
  spring(set.dist, perch.distM, time, v.moveMPerSec, dt);
  spring(set.up, perch.upM, time, v.moveMPerSec, dt);
  spring(set.fov, fovFor(killer), time, 1, dt);
  const k = 1 - Math.exp(-(4 / time) * dt);
  set.middle = { x: set.middle.x + (body.x - set.middle.x) * k, y: body.y, z: set.middle.z + (body.z - set.middle.z) * k };
  const eye = perchEye(set.middle, { way: set.way.at, distM: set.dist.at, upM: set.up.at });
  // Swinging round by the wall it's kept in, as the shoulder view is.
  const out = Math.hypot(eye.x, eye.z), most = f.arenaRadiusM - 0.15;
  if (out > most) Object.assign(eye, { x: (eye.x * most) / out, z: (eye.z * most) / out });
  const goal = lookFrom(perchEye(body, perch), lying, killer);
  for (const axis of ["x", "y", "z"] as const) spring(set.look[axis], goal[axis], time, v.lookMPerSec, dt);
  const w = s.back, at = { x: set.look.x.at, y: set.look.y.at, z: set.look.z.at };
  for (const axis of ["x", "y", "z"] as const) {
    view.eye[axis] += (eye[axis] - view.eye[axis]) * w;
    view.at[axis] += (at[axis] - view.at[axis]) * w;
  }
  view.fovRad += (set.fov.at - view.fovRad) * w;
}
