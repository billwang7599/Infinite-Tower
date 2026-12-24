import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { Body, newWielder, Wielder, World, type Entity, type Vec3 } from "@infinite-tower/shared";
import type { Fight } from "@infinite-tower/shared/fight";
import { LocalPlayer } from "../../../src/modes/components.js";
import { Blend, type BattleContext } from "../../../src/modes/battle/context.js";
import { arenaCamera, CAMERA_SWING, CAMERA_VIEWS, type ArenaView } from "../../../src/modes/battle/camera.js";
import { nearHead } from "./wallview.harness.js";

// Backed to the arena's wall and not aiming, the close view lifted over your head; a locked foe pressed in close then
// sat in the bottom fifth of the frame, under its own bar, its wind-ups unreadable. Coming into your head instead
// hid your own fighter; the eye steps out beside you along the wall and looks across at you both (wallEdge.ts,
// camera.edge.test.ts), however near the foe: no bobbing as it steps in and out.

const DEG = Math.PI / 180;
const FRAME_TIME = 1 / 60;
/** The player's and a Kobold Swordsman's real bodies: their middles over their feet. */
const ME_CENTER_M = 0.7;
const FOE_CENTER_M = 0.5;
/** A Kobold's chest and head over its feet (it stands 1.3 m), and its blade raised overhead for a wind-up. */
const FOE_CHEST_M = 0.95, FOE_HEAD_M = 1.25, FOE_BLADE_UP_M = 1.75;
const RADIUS_M = 16;
/** Pressed to the wall as a body can stand (the browser: 15.64 m out in a 16 m arena). */
const PINNED_M = RADIUS_M - 0.36;
const CLOSE = CAMERA_VIEWS.close;
const FOES_M = [0.8, 0.9, 1.0, 1.2, 1.5, 2.0];
/**
 * Readable: the chest and head stand between this far down the frame (a share of the half height, -1 its bottom edge),
 * its upper three quarters, well above the foe's bar (about -0.87), and the top edge; the raised blade on screen.
 */
const LOWEST_READABLE = -0.5;

/** A Kobold Swordsman holds a blade; a beast (a boar, a wolf) holds none. */
function arena(me: Vec3, foe: Vec3, armed = true) {
  const world = new World();
  const add = (pos: Vec3, centerHeight: number): Entity => {
    const e = world.spawn();
    world.add(e, Body, { pos, vel: { x: 0, y: 0, z: 0 }, centerHeight, collider: 0 });
    return e;
  };
  const self = add(me, ME_CENTER_M);
  world.add(self, LocalPlayer, true);
  const lock = add(foe, FOE_CENTER_M);
  if (armed) world.add(lock, Wielder, newWielder({ rightHand: "sword", leftHand: null, active: "rightHand" }, 0.7));
  const view: ArenaView = {
    yaw: 0, pitch: CLOSE.lockPitchRad, fovRad: CLOSE.fovRad, eye: { x: 0, y: 0, z: 0 }, at: { x: 0, y: 0, z: 0 },
  };
  const ctx = {
    view, lock, freeCamera: null as null | "aim", blend: new Blend(),
    actions: { lookDelta: () => ({ dx: 0, dy: 0 }) },
    polled: {
      held: new Set(), pressed: [], flicks: [], move: { x: 0, z: 0 }, turn: 0, look: 0, dragging: false, zoom: 0,
    },
    settings: { camera: { get: () => ({ sensitivity: 1 }) } },
  };
  const fight = { world, arena: { radius: RADIUS_M } } as unknown as Fight;
  return {
    ctx, camera: arenaCamera(ctx as unknown as BattleContext, CLOSE), fight, view,
    me: world.require(self, Body).pos, foe: world.require(lock, Body).pos,
  };
}

/** Where a point lands on a 16:9 frame: across and up as shares of the half width and height (±1 the edges). */
function onFrame(view: ArenaView, p: Vec3): { across: number; up: number } {
  const f = { x: view.at.x - view.eye.x, y: view.at.y - view.eye.y, z: view.at.z - view.eye.z };
  const fl = Math.hypot(f.x, f.y, f.z), fw = { x: f.x / fl, y: f.y / fl, z: f.z / fl };
  const rl = Math.hypot(fw.z, fw.x), right = { x: fw.z / rl, y: 0, z: -fw.x / rl };
  const up = { x: right.z * fw.y, y: right.x * fw.z - right.z * fw.x, z: -right.x * fw.y };
  const d = { x: p.x - view.eye.x, y: p.y - view.eye.y, z: p.z - view.eye.z };
  const depth = d.x * fw.x + d.y * fw.y + d.z * fw.z;
  const t = Math.tan(view.fovRad / 2);
  if (depth <= 1e-6) return { across: Infinity, up: -Infinity };
  return {
    across: (d.x * right.x + d.y * right.y + d.z * right.z) / depth / (t * 16 / 9),
    up: (d.x * up.x + d.y * up.y + d.z * up.z) / depth / t,
  };
}

/** Pinned to the wall at angle `a` round the arena, a foe `foeM` in front, settled locked on. */
function pinned(a: number, foeM: number, frames = 240, armed = true) {
  const me = { x: Math.sin(a) * PINNED_M, y: ME_CENTER_M, z: Math.cos(a) * PINNED_M };
  const foe = { x: Math.sin(a) * (PINNED_M - foeM), y: FOE_CENTER_M, z: Math.cos(a) * (PINNED_M - foeM) };
  const set = arena(me, foe, armed);
  for (let i = 0; i < frames; i++) set.camera(set.fight, FRAME_TIME);
  return set;
}

const at = (foe: Vec3, y: number) => ({ ...foe, y });

describe("backed to the wall and not aiming, a close foe stays readable", () => {
  test("a foe 0.8 to 2 m in front, 8 spots round the wall: its chest and head clear of the bottom, the blade overhead on screen", () => {
    for (const foeM of FOES_M) {
      for (let k = 0; k < 8; k++) {
        const s = pinned((k / 8) * 2 * Math.PI, foeM);
        const chest = onFrame(s.view, at(s.foe, FOE_CHEST_M)), head = onFrame(s.view, at(s.foe, FOE_HEAD_M));
        const blade = onFrame(s.view, at(s.foe, FOE_BLADE_UP_M));
        const what = `foe ${foeM} m, spot ${k}: chest ${chest.up.toFixed(2)}, head ${head.up.toFixed(2)}, blade ${blade.up.toFixed(2)}`;
        assert.ok(chest.up >= LOWEST_READABLE, `${what}: the chest is down in the bottom of the frame`);
        assert.ok(head.up <= 0.9, `${what}: the head is off the top`);
        assert.ok(blade.up <= 1, `${what}: the raised blade is off the top`);
        for (const p of [chest, head]) assert.ok(Math.abs(p.across) < 0.8, `${what}: off the side (${p.across.toFixed(2)})`);
      }
    }
  });

  test("pressed in close or stepped back past sword's reach, the eye stays out beside you, never in your head", () => {
    const s = pinned(0.4, 0.9);
    assert.ok(!nearHead(s.view.eye, s.me), `pressed in, in your head: eye ${JSON.stringify(s.view.eye)}`);
    assert.ok(Math.hypot(s.view.eye.x - s.me.x, s.view.eye.z - s.me.z) > 0.9, `pressed in, not beside you: ${JSON.stringify(s.view.eye)}`);
    const away = { x: Math.sin(0.4) * (PINNED_M - 3), z: Math.cos(0.4) * (PINNED_M - 3) };
    Object.assign(s.foe, away);
    for (let i = 0; i < 240; i++) s.camera(s.fight, FRAME_TIME);
    assert.ok(Math.hypot(s.view.eye.x - s.me.x, s.view.eye.z - s.me.z) > 0.9, `stepped back, not beside you: ${JSON.stringify(s.view.eye)}`);
  });

  test("a foe stepping in and out across the threshold doesn't make the camera bob", () => {
    const a = 1.1, s = pinned(a, 1.0);
    const place = (m: number) => Object.assign(s.foe, { x: Math.sin(a) * (PINNED_M - m), z: Math.cos(a) * (PINNED_M - m) });
    let low = Infinity, high = -Infinity;
    // A Kobold's footwork: in to 1 m and back out to 2 m, once a second, for four seconds.
    for (let i = 0; i < 240; i++) {
      place(1.5 - 0.5 * Math.cos((i / 60) * 2 * Math.PI));
      s.camera(s.fight, FRAME_TIME);
      if (i >= 30) {
        low = Math.min(low, s.view.eye.y);
        high = Math.max(high, s.view.eye.y);
      }
    }
    assert.ok(high - low < 0.1, `the eye bobbed ${(high - low).toFixed(2)} m`);
  });

  test("easing down and back up: no jump in position, no turn past the cap", () => {
    const a = 2.3, s = pinned(a, 3);
    const place = (m: number) => Object.assign(s.foe, { x: Math.sin(a) * (PINNED_M - m), z: Math.cos(a) * (PINNED_M - m) });
    const look = () => {
      const f = { x: s.view.at.x - s.view.eye.x, y: s.view.at.y - s.view.eye.y, z: s.view.at.z - s.view.eye.z };
      const n = Math.hypot(f.x, f.y, f.z);
      return { x: f.x / n, y: f.y / n, z: f.z / n };
    };
    let most = 0, mostTurn = 0;
    const step = () => {
      const eye = { ...s.view.eye }, was = look();
      s.camera(s.fight, FRAME_TIME);
      const now = look();
      most = Math.max(most, Math.hypot(s.view.eye.x - eye.x, s.view.eye.y - eye.y, s.view.eye.z - eye.z));
      mostTurn = Math.max(mostTurn, Math.acos(Math.min(1, was.x * now.x + was.y * now.y + was.z * now.z)));
    };
    // A lunge in from 3 m to 0.9 m over a third of a second, a pause, then back out to 3 m and waiting.
    for (let i = 0; i <= 20; i++) { place(3 - (2.1 * i) / 20); step(); }
    for (let i = 0; i < 90; i++) step();
    for (let i = 0; i <= 20; i++) { place(0.9 + (2.1 * i) / 20); step(); }
    for (let i = 0; i < 180; i++) step();
    assert.ok(most < 0.15, `the eye jumped ${most.toFixed(3)} m in a frame`);
    assert.ok(mostTurn <= CAMERA_SWING.maxTurnRadPerSec * FRAME_TIME + 1e-6, `the look turned ${(mostTurn / DEG).toFixed(2)}° in a frame`);
  });

  // A beast (an enemy with no weapon) steps the eye out beside you instead: camera.wallbeast.test.ts.
  test("a foe with no weapon that isn't an enemy (an ally, a sparring player) pressed in close: out beside you too", () => {
    const s = pinned(0.7, 1.2, 240, false);
    assert.ok(Math.hypot(s.view.eye.x - s.me.x, s.view.eye.z - s.me.z) > 0.9 && !nearHead(s.view.eye, s.me), `not beside you: ${JSON.stringify(s.view.eye)}`);
  });

  test("in the open, a foe pressed in close changes nothing: the eye stays out over your shoulder", () => {
    const me = { x: 0, y: ME_CENTER_M, z: 0 }, s = arena(me, { x: 0, y: FOE_CENTER_M, z: 0.9 });
    for (let i = 0; i < 240; i++) s.camera(s.fight, FRAME_TIME);
    assert.ok(!nearHead(s.view.eye, me), "out over your shoulder, as ever");
    assert.ok(s.view.eye.y < me.y + 1.2, "and not lifted");
  });
});
