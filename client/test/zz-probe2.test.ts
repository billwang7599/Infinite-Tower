import assert from "node:assert/strict";
import { test } from "node:test";
import { Body, Enemy, Fighter, newWielder, Wielder, World, type EnemyData, type Entity, type Vec3 } from "@infinite-tower/shared";
import type { Fight } from "@infinite-tower/shared/fight";
import { LocalPlayer } from "../src/modes/components.js";
import { Blend, type BattleContext } from "../src/modes/battle/context.js";
import { arenaCamera, blocksView, CAMERA_SWING, CAMERA_VIEWS, type ArenaView } from "../src/modes/battle/camera.js";

// Backed to the arena's edge in the close view, the eye has no room behind you. It used to crane up over your head and
// look ahead: on film, a sword tip and a lot of ground, your fighter under the frame (n3-play e1-* shots). Pinned or
// backing in, with a locked foe anywhere from 1.2 to 16 m off, armed or a beast: your head, shoulders and sword arm and
// the whole foe stay on a 16:9 frame, the foe not behind you, and the view never jumps or whips round.

const FRAME_TIME = 1 / 60;
const RADIUS_M = 16;
/** Pressed to the wall as a body can stand (the browser: 0.36 m in from a 16 m arena's edge). */
const PINNED_M = RADIUS_M - 0.36;
/** The player's body (shared PLAYER: 1.4 m tall) and two foes: a Kobold Swordsman and a Wild Boar. */
const ME = { center: 0.7, height: 1.4 };
const KOBOLD = { center: 0.5, height: 1.3, armed: true, top: 1.75 } as const;
const BOAR = { center: 0.86, height: 1.0, armed: false, top: 1.0 } as const;
type Foe = typeof KOBOLD | typeof BOAR;
const FOES_M = [1.2, 1.6, 2.4, 3.5, 5, 7, 10, 13, 16];
/** Inside the frame, a little in from its edges (±1); the foe's bar runs along the bottom, about -0.87. */
const EDGE = 0.95, BOTTOM = -0.85;
/** Walking pace (shared PLAYER.moveSpeed). */
const WALK_MPS = 6;
/** The most the eye may move in a frame: a little over walking with you, never a jump. */
const EYE_STEP_MOST_M = 0.2;
const TURN_MOST_RAD = CAMERA_SWING.maxTurnRadPerSec * FRAME_TIME + 1e-6;
/**
 * Crossing over you to your other side, you (and an armed foe's raised blade, at the top edge) may leave the frame this
 * many frames in a row (a third of a second): measured 17-19 at 2-3 m.
 */
const CROSSING_MOST = 20;

function arena(foeKind: Foe) {
  const world = new World();
  const add = (center: number, height: number, side: number): Entity => {
    const e = world.spawn();
    world.add(e, Body, { pos: { x: 0, y: center, z: 0 }, vel: { x: 0, y: 0, z: 0 }, centerHeight: center, collider: 0 });
    world.add(e, Fighter, { team: side > 0 ? "player" : "enemy", side, radius: 0.35, heightM: height } as never);
    return e;
  };
  const self = add(ME.center, ME.height, 1);
  world.add(self, LocalPlayer, true);
  const lock = add(foeKind.center, foeKind.height, -1);
  world.add(lock, Enemy, {} as EnemyData);
  if (foeKind.armed) world.add(lock, Wielder, newWielder({ rightHand: "sword", leftHand: null, active: "rightHand" }, 0.7));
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
  /** You `outM` from the middle at angle `a`, the foe `foeM` off toward the middle, turned `offRad` off straight in. */
  const stand = (a: number, outM: number, foeM: number, offRad = 0) => {
    Object.assign(me, { x: Math.sin(a) * outM, z: Math.cos(a) * outM });
    const inward = a + Math.PI + offRad;
    Object.assign(foe, { x: me.x + Math.sin(inward) * foeM, z: me.z + Math.cos(inward) * foeM });
  };
  return { view, me, foe, stand, frame: () => camera(fight, FRAME_TIME) };
}

/** Where a point lands on a 16:9 frame: across and up as shares of the half width and height (±1 the edges). */
function onFrame(view: ArenaView, p: Vec3): { across: number; up: number } {
  const f = { x: view.at.x - view.eye.x, y: view.at.y - view.eye.y, z: view.at.z - view.eye.z };
  const fl = Math.hypot(f.x, f.y, f.z), fw = { x: f.x / fl, y: f.y / fl, z: f.z / fl };
  const rl = Math.hypot(fw.z, fw.x), right = { x: fw.z / rl, y: 0, z: -fw.x / rl };
  const up = { x: right.z * fw.y, y: right.x * fw.z - right.z * fw.x, z: -right.x * fw.y };
  const d = { x: p.x - view.eye.x, y: p.y - view.eye.y, z: p.z - view.eye.z };
  const depth = d.x * fw.x + d.y * fw.y + d.z * fw.z, t = Math.tan(view.fovRad / 2);
  if (depth <= 1e-6) return { across: Infinity, up: -Infinity };
  return { across: (d.x * right.x + d.y * right.y + d.z * right.z) / depth / ((t * 16) / 9), up: (d.x * up.x + d.y * up.y + d.z * up.z) / depth / t };
}

const inFrame = (p: { across: number; up: number }, bottom = -EDGE) => Math.abs(p.across) <= EDGE && p.up <= EDGE && p.up >= bottom;

/** Your head, both shoulders and your sword hand (right, held out in front), facing the foe. */
function myParts(me: Vec3, foe: Vec3): Record<string, Vec3> {
  const tx = foe.x - me.x, tz = foe.z - me.z, n = Math.hypot(tx, tz), fx = tx / n, fz = tz / n, rx = fz, rz = -fx;
  const feet = me.y - ME.center, at = (side: number, ahead: number, y: number) =>
    ({ x: me.x + rx * side + fx * ahead, y: feet + y, z: me.z + rz * side + fz * ahead });
  return { head: at(0, 0, 1.3), "left shoulder": at(-0.2, 0, 1.1), "right shoulder": at(0.2, 0, 1.1), "sword hand": at(0.3, 0.35, 0.9) };
}

/** The foe's feet and top (an armed one's blade raised overhead), its middle and either side. */
function foeParts(foe: Vec3, me: Vec3, kind: Foe): Record<string, Vec3> {
  const tx = foe.x - me.x, tz = foe.z - me.z, n = Math.hypot(tx, tz), rx = tz / n, rz = -tx / n;
  const feet = foe.y - kind.center, at = (side: number, y: number) => ({ x: foe.x + rx * side, y: feet + y, z: foe.z + rz * side });
  return { feet: at(0, 0), top: at(0, kind.top), "left side": at(-0.35, kind.height / 2), "right side": at(0.35, kind.height / 2) };
}

function framingFaults(s: ReturnType<typeof arena>, kind: Foe): string[] {
  const faults: string[] = [];
  for (const [name, p] of Object.entries(myParts(s.me, s.foe))) {
    const f = onFrame(s.view, p);
    if (!inFrame(f)) faults.push(`your ${name} off the frame (${f.across.toFixed(2)}, ${f.up.toFixed(2)})`);
  }
  for (const [name, p] of Object.entries(foeParts(s.foe, s.me, kind))) {
    const f = onFrame(s.view, p);
    if (!inFrame(f, BOTTOM)) faults.push(`the foe's ${name} off the frame (${f.across.toFixed(2)}, ${f.up.toFixed(2)})`);
  }
  const feet = (p: Vec3, c: number) => ({ ...p, y: p.y - c });
  if (blocksView(s.view.eye, feet(s.me, ME.center), ME.height, feet(s.foe, kind.center), kind.height)) faults.push("the foe behind you");
  return faults;
}

/** The frame-to-frame watch: how far the eye moved and how far the look turned, at most. */
function watch(s: ReturnType<typeof arena>) {
  const dir = () => {
    const f = { x: s.view.at.x - s.view.eye.x, y: s.view.at.y - s.view.eye.y, z: s.view.at.z - s.view.eye.z }, n = Math.hypot(f.x, f.y, f.z);
    return { x: f.x / n, y: f.y / n, z: f.z / n };
  };
  let eye = { ...s.view.eye }, look = dir();
  const most = { step: 0, turn: 0, fov: 0 };
  let fov = s.view.fovRad;
  return {
    most,
    frame() {
      s.frame();
      const now = dir();
      most.step = Math.max(most.step, Math.hypot(s.view.eye.x - eye.x, s.view.eye.y - eye.y, s.view.eye.z - eye.z));
      most.turn = Math.max(most.turn, Math.acos(Math.min(1, look.x * now.x + look.y * now.y + look.z * now.z)));
      most.fov = Math.max(most.fov, Math.abs(s.view.fovRad - fov));
      eye = { ...s.view.eye };
      look = now;
      fov = s.view.fovRad;
    },
  };
}


test("probe strafe", () => {
  for (const foeM of [1.3, 3]) { const kind = KOBOLD; const s = arena(kind), a0 = 0.9;
  s.stand(a0, PINNED_M, foeM); const foe = { ...s.foe };
  for (let i = 0; i < 240; i++) s.frame();
  for (let i = 1; i <= 40; i++) {
    const a = a0 + ((WALK_MPS * FRAME_TIME * i) / PINNED_M);
    Object.assign(s.me, { x: Math.sin(a) * PINNED_M, z: Math.cos(a) * PINNED_M }); Object.assign(s.foe, foe); s.frame();
    const e = s.view.eye, m = s.me; const h = onFrame(s.view, myParts(s.me, s.foe).head), ft = onFrame(s.view, foeParts(s.foe, s.me, kind).feet), tp = onFrame(s.view, foeParts(s.foe, s.me, kind).top);
    const fd = { x: s.foe.x - m.x, z: s.foe.z - m.z }, nn = Math.hypot(m.x, m.z); console.log("   foeDir", fd.x.toFixed(2), fd.z.toFixed(2), "in", (-m.x / nn).toFixed(2), (-m.z / nn).toFixed(2)); console.log(foeM, i, "eyeOff", (e.x-m.x).toFixed(2), (e.y).toFixed(2), (e.z-m.z).toFixed(2), "flat", Math.hypot(e.x-m.x,e.z-m.z).toFixed(2), "fov", (s.view.fovRad*57.3).toFixed(0), "head", h.across.toFixed(2), h.up.toFixed(2), "feet", ft.across.toFixed(2), ft.up.toFixed(2), "top", tp.up.toFixed(2));
  } }
});
