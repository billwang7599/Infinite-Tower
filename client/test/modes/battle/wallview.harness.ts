import {
  Body, Enemy, Fighter, Health, newWielder, Skilled, Wielder, World, type EnemyData, type EnemyId, type Entity, type HealthData, type SkilledData, type Vec3, type WielderData,
} from "@infinite-tower/shared";
import type { Fight } from "@infinite-tower/shared/fight";
import { LocalPlayer } from "../../../src/modes/components.js";
import { Blend, type BattleContext } from "../../../src/modes/battle/context.js";
import { arenaCamera, CAMERA_VIEWS, type ArenaView } from "../../../src/modes/battle/camera.js";

// A close-view fight for watching the camera at the arena's wall, aiming or not, with any of the three kinds of foe:
// a Kobold Swordsman (a blade), a boar (a beast) and the Quarry Warden (a giant), at their fight bodies' sizes.

export const FRAME_TIME = 1 / 60;
export const RADIUS_M = 16;
/** Pressed to the wall as a body can stand (the browser: 15.64 m out in a 16 m arena). */
export const PINNED_M = RADIUS_M - 0.36;
export const ME = { center: 0.7, height: 1.4, radius: 0.35 } as const;
export const KOBOLD = { center: 0.5, height: 1.3, radius: 0.5, armed: true, bladeUpM: 1.75 } as const;
export const BOAR = { center: 0.85, height: 1.7, radius: 0.85, armed: false, bladeUpM: 1.7 } as const;
export const GIANT = { center: 2.8, height: 5.6, radius: 1.6, armed: false, bladeUpM: 5.6 } as const;
export type Kind = { id?: EnemyId } & (typeof KOBOLD | typeof BOAR | typeof GIANT);

/** What you hold, for how you lie when beaten; you always face the foe. */
export const SHIELDED: WielderData["hands"] = { rightHand: "sword", leftHand: "wooden-shield", active: "rightHand" };

export function arena(kind: Kind, hands = SHIELDED) {
  const world = new World();
  const add = (center: number, height: number, radius: number, side: number): Entity => {
    const e = world.spawn();
    world.add(e, Body, { pos: { x: 0, y: center, z: 0 }, vel: { x: 0, y: 0, z: 0 }, centerHeight: center, collider: 0 });
    world.add(e, Fighter, { team: side > 0 ? "player" : "enemy", side, radius, heightM: height });
    return e;
  };
  const self = add(ME.center, ME.height, ME.radius, 1);
  world.add(self, LocalPlayer, true);
  const health = world.add(self, Health, { hp: 100, max: 100, floor: 0 } as HealthData);
  world.add(self, Wielder, newWielder(hands, 0.7));
  const skilled = world.add(self, Skilled, { aim: { x: 0, z: 1 } } as SkilledData);
  const lock = add(kind.center, kind.height, kind.radius, -1);
  const enemy = { yaw: 0, def: { id: kind.id } } as EnemyData;
  world.add(lock, Enemy, enemy);
  if (kind.armed) world.add(lock, Wielder, newWielder({ rightHand: "sword", leftHand: null, active: "rightHand" }, 0.7));
  let calmFx = false;
  const close = CAMERA_VIEWS.close;
  const view: ArenaView = { yaw: 0, pitch: close.lockPitchRad, fovRad: close.fovRad, eye: { x: 0, y: 0, z: 0 }, at: { x: 0, y: 0, z: 0 } };
  const ctx = {
    view, lock, freeCamera: null as null | "aim", blend: new Blend(), actions: { lookDelta: () => ({ dx: 0, dy: 0 }) },
    polled: { held: new Set(), pressed: [], flicks: [], move: { x: 0, z: 0 }, turn: 0, look: 0, dragging: false, zoom: 0 },
    settings: { camera: { get: () => ({ sensitivity: 1, calmFx }) } },
  };
  const fight = { world, arena: { radius: RADIUS_M } } as unknown as Fight;
  const camera = arenaCamera(ctx as unknown as BattleContext, close);
  const me = world.require(self, Body).pos, foe = world.require(lock, Body).pos;
  /** You `wallM` in from the wall (your middle) at angle `a` round the ring, the foe `foeM` further in (`sideRad` off straight in). */
  const place = (a: number, wallM: number, foeM: number, sideRad = 0) => {
    const out = RADIUS_M - wallM;
    Object.assign(me, { x: Math.sin(a) * out, z: Math.cos(a) * out });
    const way = a + Math.PI + sideRad;
    Object.assign(foe, { x: me.x + Math.sin(way) * foeM, z: me.z + Math.cos(way) * foeM });
    enemy.yaw = Math.atan2(me.x - foe.x, me.z - foe.z);
    skilled.aim = { x: (foe.x - me.x) / foeM, z: (foe.z - me.z) / foeM };
  };
  return {
    self, view, me, foe, kind, ctx, fight, health,
    calm: (on: boolean) => { calmFx = on; },
    place,
    aim: (on: boolean) => { ctx.freeCamera = on ? "aim" : null; },
    frame: (dt = FRAME_TIME) => camera(fight, dt),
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
  return {
    across: (d.x * right.x + d.y * right.y + d.z * right.z) / depth / ((t * 16) / 9),
    up: (d.x * up.x + d.y * up.y + d.z * up.z) / depth / t,
  };
}

/** The nearest the eye comes to your body: a line from your feet to the top of your head, `radius` round it. */
export function toBody(eye: Vec3, me: Vec3): number {
  const floor = me.y - ME.center, y = Math.min(Math.max(eye.y, floor), floor + ME.height);
  return Math.hypot(eye.x - me.x, eye.y - y, eye.z - me.z) - ME.radius;
}

/** The eye's distance from your eyes (the old "in your head" test: under 1.2 m it hid your body). */
export const toHead = (eye: Vec3, me: Vec3): number => Math.hypot(eye.x - me.x, eye.y - me.y - 0.5, eye.z - me.z);

export const lookOf = (view: ArenaView): Vec3 => {
  const f = { x: view.at.x - view.eye.x, y: view.at.y - view.eye.y, z: view.at.z - view.eye.z }, n = Math.hypot(f.x, f.y, f.z);
  return { x: f.x / n, y: f.y / n, z: f.z / n };
};

/** Whether the eye is within 1.2 m of your eyes (where the old aim view, in your head, hid your body). */
export const nearHead = (eye: Vec3, me: Vec3): boolean => toHead(eye, me) < 1.2;
