import { Body, Enemy, Fighter, World, type EnemyData, type Entity, type Vec3 } from "@infinite-tower/shared";
import type { Fight } from "@infinite-tower/shared/fight";
import { LocalPlayer } from "../../../src/modes/components.js";
import { Blend, type BattleContext } from "../../../src/modes/battle/context.js";
import { arenaCamera, CAMERA_VIEWS, type ArenaView } from "../../../src/modes/battle/camera.js";
import { roomNeeded } from "../../../src/visuals/enemies/snoutRoom.js";
import { BOAR_MUZZLE } from "../../../src/visuals/enemies/wild-boar/model.js";

// A close-view fight with a boar or the Quarry Warden locked, for watching where the foe's own parts land on the frame:
// the boar's head (out in front of its body, where its tells show) and the giant's arms (its Hammer and Sweep).

export const FRAME_TIME = 1 / 60;
export const RADIUS_M = 16;
export const PINNED_M = RADIUS_M - 0.36;
const ME = { center: 0.7, height: 1.4 };
/** The boar's body as the fight has it, and the Warden's (shared defs). */
export const BOAR = { center: 0.85, height: 1.7, radius: 0.85 } as const;
export const GIANT = { center: 2.8, height: 5.6, radius: 1.6 } as const;
type Kind = typeof BOAR | typeof GIANT;

export function arena(kind: Kind) {
  const world = new World();
  const add = (center: number, height: number, radius: number, side: number): Entity => {
    const e = world.spawn();
    world.add(e, Body, { pos: { x: 0, y: center, z: 0 }, vel: { x: 0, y: 0, z: 0 }, centerHeight: center, collider: 0 });
    world.add(e, Fighter, { team: side > 0 ? "player" : "enemy", side, radius, heightM: height } as never);
    return e;
  };
  const self = add(ME.center, ME.height, 0.35, 1);
  world.add(self, LocalPlayer, true);
  const lock = add(kind.center, kind.height, kind.radius, -1);
  const enemy = { yaw: 0 } as EnemyData;
  world.add(lock, Enemy, enemy);
  const close = CAMERA_VIEWS.close;
  const view: ArenaView = { yaw: 0, pitch: close.lockPitchRad, fovRad: close.fovRad, eye: { x: 0, y: 0, z: 0 }, at: { x: 0, y: 0, z: 0 } };
  const ctx = {
    view, lock, freeCamera: null, blend: new Blend(), actions: { lookDelta: () => ({ dx: 0, dy: 0 }) },
    polled: { held: new Set(), pressed: [], flicks: [], move: { x: 0, z: 0 }, turn: 0, look: 0, dragging: false, zoom: 0 },
    settings: { camera: { get: () => ({ sensitivity: 1 }) } },
  };
  const fight = { world, arena: { radius: RADIUS_M } } as unknown as Fight;
  const camera = arenaCamera(ctx as unknown as BattleContext, close);
  const me = world.require(self, Body).pos, foe = world.require(lock, Body).pos;
  return {
    view, me, foe, enemy,
    /** The foe turned toward you, `offRad` short of it (mid-turn). */
    face: (offRad = 0) => { enemy.yaw = Math.atan2(me.x - foe.x, me.z - foe.z) + offRad; },
    frame: () => camera(fight, FRAME_TIME),
  };
}
export type Scene = ReturnType<typeof arena>;

/** Where a point lands on a 16:9 frame (±1 the edges), or null behind the eye. */
export function onFrame(view: ArenaView, p: Vec3): { across: number; up: number } | null {
  const f = { x: view.at.x - view.eye.x, y: view.at.y - view.eye.y, z: view.at.z - view.eye.z };
  const fl = Math.hypot(f.x, f.y, f.z), fw = { x: f.x / fl, y: f.y / fl, z: f.z / fl };
  const rl = Math.hypot(fw.z, fw.x), right = { x: fw.z / rl, y: 0, z: -fw.x / rl };
  const up = { x: right.z * fw.y, y: right.x * fw.z - right.z * fw.x, z: -right.x * fw.y };
  const d = { x: p.x - view.eye.x, y: p.y - view.eye.y, z: p.z - view.eye.z };
  const depth = d.x * fw.x + d.y * fw.y + d.z * fw.z, t = Math.tan(view.fovRad / 2);
  if (depth <= 1e-6) return null;
  return { across: (d.x * right.x + d.y * right.y + d.z * right.z) / depth / ((t * 16) / 9), up: (d.x * up.x + d.y * up.y + d.z * up.z) / depth / t };
}

/** Inside the frame, and above the foe's bar along the bottom (about -0.87). */
export const EDGE = 0.95, BOTTOM = -0.85;
const shown = (f: { across: number; up: number } | null) => f !== null && Math.abs(f.across) <= EDGE && f.up <= EDGE && f.up >= BOTTOM;

/** A part on the foe's model: `side` to its right, `ahead` of its middle, `up` over its feet, by its facing. */
function part(s: Scene, kind: Kind, side: number, ahead: number, up: number): Vec3 {
  const fx = Math.sin(s.enemy.yaw), fz = Math.cos(s.enemy.yaw);
  return { x: s.foe.x + fx * ahead + fz * side, y: s.foe.y - kind.center + up, z: s.foe.z + fz * ahead - fx * side };
}

/**
 * The boar's head (wild-boar/model.ts: the nose disc, the brow between the ears), drawn standing back from you as
 * snoutRoom.ts has it when you're right in front.
 */
export const boarHead = (s: Scene): Record<string, Vec3> => {
  const back = roomNeeded(s.foe, s.enemy.yaw, BOAR_MUZZLE.tipZ, BOAR_MUZZLE.halfWidthM, [{ x: s.me.x, z: s.me.z, radius: 0.35 }]);
  return { snout: part(s, BOAR, 0, BOAR_MUZZLE.tipZ - back, BOAR_MUZZLE.tipY), brow: part(s, BOAR, 0, 0.95 - back, 1.3) };
};

/** The Warden's arms hanging (quarry-warden/model.ts: shoulders' outsides, hands) and its head. */
export const giantArms = (s: Scene): Record<string, Vec3> => ({
  "left shoulder": part(s, GIANT, -2.5, 0, 4.9), "right shoulder": part(s, GIANT, 2.5, 0, 4.9),
  "left hand": part(s, GIANT, -2.2, 0, 0.6), "right hand": part(s, GIANT, 2.2, 0, 0.6), head: part(s, GIANT, 0, 0, 5.6),
});

/** Your head and both shoulders, facing the foe. */
export function myParts(s: Scene): Record<string, Vec3> {
  const tx = s.foe.x - s.me.x, tz = s.foe.z - s.me.z, n = Math.hypot(tx, tz) || 1, rx = tz / n, rz = -tx / n, feet = s.me.y - ME.center;
  return {
    head: { x: s.me.x, y: feet + 1.3, z: s.me.z },
    "left shoulder": { x: s.me.x - rx * 0.2, y: feet + 1.1, z: s.me.z - rz * 0.2 },
    "right shoulder": { x: s.me.x + rx * 0.2, y: feet + 1.1, z: s.me.z + rz * 0.2 },
  };
}

/** The names of `parts` off the frame. */
export const lost = (s: Scene, parts: Record<string, Vec3>, edge = shown): string[] =>
  Object.entries(parts).filter(([, p]) => !edge(onFrame(s.view, p))).map(([n]) => n);
/** Yours are only required inside the frame itself (±1), as camera.strafe.test.ts has it. */
export const mineLost = (s: Scene): string[] =>
  lost(s, myParts(s), (f) => f !== null && Math.abs(f.across) <= 1 && Math.abs(f.up) <= 1);

/** How steeply the view looks down (radians). */
export const downRad = (s: Scene): number => {
  const v = s.view, dx = v.at.x - v.eye.x, dy = v.at.y - v.eye.y, dz = v.at.z - v.eye.z;
  return -Math.atan2(dy, Math.hypot(dx, dz));
};

/** You `outM` from the middle at angle `a`, the foe `foeM` off toward the middle. */
export function stand(s: Scene, a: number, outM: number, foeM: number): void {
  Object.assign(s.me, { x: Math.sin(a) * outM, z: Math.cos(a) * outM });
  const inward = a + Math.PI;
  Object.assign(s.foe, { x: s.me.x + Math.sin(inward) * foeM, z: s.me.z + Math.cos(inward) * foeM });
}
