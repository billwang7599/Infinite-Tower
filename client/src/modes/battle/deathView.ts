import { Body, Enemy, Fighter, Health, wrapAngle, type Entity, type Vec3, type World } from "@infinite-tower/shared";
import { LocalPlayer } from "../components.js";
import type { ArenaView } from "./camera.js";
import type { Blend } from "./context.js";
import { choosePerch, fallenSpots, fovFor, hiddenShare, perchCost, perchEye, standingSpots, type Perch, type Standing } from "./deathFraming.js";
import { GIANT_HEIGHT_M } from "./giantView.js";
import { keepInFrame } from "./inFrame.js";

/**
 * Fallen, the fight's view lets go of the shoulder and settles: up and back to a steady look at your body, the killer
 * in the picture and nobody standing in the way (deathFraming.ts picks where). It moves only as a damped spring from
 * where the view was, so nothing snaps; once there it holds still, and picks a new side only if someone comes to stand
 * in the way. Drawing only: how long death lasts and when you may leave are the fight's.
 */
export const DEATH_VIEW = {
  /** About how long it takes to settle, and with "Reduce flashes and shake" on (s). */
  settleTime: 0.75, calmSettleTime: 1.1,
  /** Round the body the eye never swings faster than this, (nearer than
   * `swingFromM`, as from there), nor comes in, out or up faster than `moveMPerSec`. */
  swingMPerSec: 9, swingFromM: 3, moveMPerSec: 5, lookMPerSec: 3,
  /** A side already picked is kept until this much of the body is hidden, or its cost beats a new one by `betterBy`. */
  hiddenMost: 0.05, betterBy: 0.4,
  /** Someone in the way, a new side is looked for this often (s). */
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
  body: Vec3;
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

/** Everyone still up but you, as they stand, and the one to keep in the picture: the lock, or else the nearest. */
function whoStands(world: World, blend: Blend, body: Vec3, lock: Entity | null): { killer: Standing | null; all: Standing[] } {
  let killer: Standing | null = null, nearest = Infinity;
  const all: Standing[] = [];
  for (const [e, b, fighter] of world.query(Body, Fighter)) {
    const health = world.get(e, Health);
    if (world.has(e, LocalPlayer) || (health && health.hp <= health.floor)) continue;
    const pos = blend.pos(world, e), enemy = world.get(e, Enemy);
    const s: Standing = {
      at: { x: pos.x, y: pos.y - b.centerHeight, z: pos.z }, yaw: enemy?.yaw ?? 0, radiusM: fighter.radius, heightM: fighter.heightM,
      // A beast's ball is as tall as it's wide; a person's body is taller, and a giant stands on two legs.
      beast: enemy !== undefined && fighter.heightM < GIANT_HEIGHT_M && fighter.heightM <= 2 * fighter.radius,
    };
    all.push(s);
    const off = e === lock ? -1 : Math.hypot(pos.x - body.x, pos.z - body.z);
    if (off < nearest) [killer, nearest] = [s, off];
  }
  return { killer, all };
}

/** Where the settled view from `eye` looks: at the body, leaning to the killer, turned to keep both on the picture. */
function lookFrom(eye: Vec3, body: Vec3, killer: Standing | null): Vec3 {
  const v = DEATH_VIEW, dx = killer ? killer.at.x - body.x : 0, dz = killer ? killer.at.z - body.z : 0;
  const share = Math.min(v.lookShare, v.lookMostM / Math.max(1e-3, Math.hypot(dx, dz)));
  const at = { x: body.x + dx * share, y: body.y + v.lookUpM, z: body.z + dz * share };
  return keepInFrame(eye, at, fovFor(killer), fallenSpots(body), killer ? standingSpots(killer, body) : []);
}

export interface DeathFrame {
  world: World; blend: Blend; me: Entity; lock: Entity | null; arenaRadiusM: number;
  /** Down, and not looking round on your own. */
  down: boolean;
  calm: boolean; fresh: boolean; dt: number;
}

/** This frame's view (in place) with you down: `view` holds the shoulder view's, and gets the death view's instead. */
export function followDeath(s: DeathView, view: ArenaView, last: Pick<ArenaView, "eye" | "at" | "fovRad">, f: DeathFrame): void {
  const { world, blend, me, dt } = f, v = DEATH_VIEW;
  if (f.fresh) Object.assign(s, newDeathView());
  s.back = f.down ? 1 : Math.max(0, s.back - dt / v.returnTime);
  if (s.back <= 0) {
    s.settling = null;
    return;
  }
  const pos = blend.pos(world, me), body = { x: pos.x, y: pos.y - world.require(me, Body).centerHeight, z: pos.z };
  const { killer, all } = whoStands(world, blend, body, f.lock), clearM = f.arenaRadiusM - v.wallMarginM;
  let set = s.settling;
  if (!set) {
    const ex = last.eye.x - body.x, ez = last.eye.z - body.z, way = Math.atan2(ex, ez), reach = Math.hypot(ex, last.eye.y - body.y, ez);
    const lx = last.at.x - last.eye.x, ly = last.at.y - last.eye.y, lz = last.at.z - last.eye.z, k = reach / Math.max(1e-6, Math.hypot(lx, ly, lz));
    set = s.settling = {
      body, perch: choosePerch(body, killer, all, way, clearM), wait: v.lookAgainTime,
      way: newSpring(way), dist: newSpring(Math.hypot(ex, ez)), up: newSpring(last.eye.y - body.y), fov: newSpring(last.fovRad),
      look: { x: newSpring(last.eye.x + lx * k), y: newSpring(last.eye.y + ly * k), z: newSpring(last.eye.z + lz * k) },
    };
  } else if ((set.wait -= dt) <= 0 && hiddenShare(perchEye(body, set.perch), body, all) > v.hiddenMost) {
    set.wait = v.lookAgainTime;
    const next = choosePerch(body, killer, all, set.way.at, clearM);
    if (perchCost(next, body, killer, all) + v.betterBy < perchCost(set.perch, body, killer, all)) set.perch = next;
  }
  const time = f.calm ? v.calmSettleTime : v.settleTime, { perch } = set;
  // The body slides a little as it falls: the view goes along with it, eased by the same springs.
  spring(set.way, set.way.at + wrapAngle(perch.way - set.way.at), time, v.swingMPerSec / Math.max(v.swingFromM, set.dist.at), dt);
  spring(set.dist, perch.distM, time, v.moveMPerSec, dt);
  spring(set.up, perch.upM, time, v.moveMPerSec, dt);
  spring(set.fov, fovFor(killer), time, 1, dt);
  const k = 1 - Math.exp(-(4 / time) * dt);
  set.body = { x: set.body.x + (body.x - set.body.x) * k, y: body.y, z: set.body.z + (body.z - set.body.z) * k };
  const eye = perchEye(set.body, { way: set.way.at, distM: set.dist.at, upM: set.up.at });
  // Swinging round by the wall it's kept in, as the shoulder view is.
  const out = Math.hypot(eye.x, eye.z), most = f.arenaRadiusM - 0.15;
  if (out > most) Object.assign(eye, { x: (eye.x * most) / out, z: (eye.z * most) / out });
  const goal = lookFrom(perchEye(body, perch), body, killer);
  for (const axis of ["x", "y", "z"] as const) spring(set.look[axis], goal[axis], time, v.lookMPerSec, dt);
  const w = s.back, at = { x: set.look.x.at, y: set.look.y.at, z: set.look.z.at };
  for (const axis of ["x", "y", "z"] as const) {
    view.eye[axis] += (eye[axis] - view.eye[axis]) * w;
    view.at[axis] += (at[axis] - view.at[axis]) * w;
  }
  view.fovRad += (set.fov.at - view.fovRad) * w;
}
