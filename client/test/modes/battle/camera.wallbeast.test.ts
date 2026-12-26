import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { Body, Enemy, World, type EnemyData, type Vec3 } from "@infinite-tower/shared";
import type { Fight } from "@infinite-tower/shared/fight";
import { LocalPlayer } from "../../../src/modes/components.js";
import { Blend, type BattleContext } from "../../../src/modes/battle/context.js";
import { arenaCamera, CAMERA_SWING, CAMERA_VIEWS, type ArenaView } from "../../../src/modes/battle/camera.js";

// Measured in the browser (night 2): backed to the wall of a 16 m arena (15.64 m out), a Wild Boar standing 1.24 m in
// front, the lifted close view put the eye 1.9 m straight over the player, looking at a point 1.4 m ahead. The boar's
// back filled the lower half of the frame and its head, where its wind-up shows, sat under the bottom edge.

const FRAME_TIME = 1 / 60;
const ME_CENTER_M = 0.71, BOAR_CENTER_M = 0.86;
const RADIUS_M = 16, PINNED_M = 15.64;
/** A boar's snout and brow: this far from its middle toward you, at these heights over the floor. */
const BOAR_HEAD_AHEAD_M = 0.55, BOAR_SNOUT_M = 0.45, BOAR_BROW_M = 0.75;
/** On screen and clear of the foe's bar along the bottom (about -0.87 of the half height). */
const LOWEST = -0.8;

function pinnedBoar(a: number, boarM: number) {
  const world = new World(), blend = new Blend();
  const out = (m: number, y: number) => ({ x: Math.sin(a) * m, y, z: Math.cos(a) * m });
  const add = (pos: Vec3, centerHeight: number) => {
    const e = world.spawn();
    world.add(e, Body, { pos, vel: { x: 0, y: 0, z: 0 }, centerHeight, collider: 0 });
    return e;
  };
  const self = add(out(PINNED_M, ME_CENTER_M), ME_CENTER_M);
  world.add(self, LocalPlayer, true);
  const lock = add(out(PINNED_M - boarM, BOAR_CENTER_M), BOAR_CENTER_M);
  // A beast: an enemy with no weapon (the camera reads only that it is one).
  world.add(lock, Enemy, {} as EnemyData);
  const close = CAMERA_VIEWS.close;
  const view: ArenaView = { yaw: 0, pitch: close.lockPitchRad, fovRad: close.fovRad, eye: { x: 0, y: 0, z: 0 }, at: { x: 0, y: 0, z: 0 } };
  const ctx = {
    view, lock, freeCamera: null, blend, actions: { lookDelta: () => ({ dx: 0, dy: 0 }) },
    polled: { held: new Set(), pressed: [], flicks: [], move: { x: 0, z: 0 }, turn: 0, look: 0, dragging: false, zoom: 0 },
    settings: { camera: { get: () => ({ sensitivity: 1 }) } },
  };
  const fight = { world, arena: { radius: RADIUS_M } } as unknown as Fight;
  const camera = arenaCamera(ctx as unknown as BattleContext, close);
  const boar = world.require(lock, Body).pos;
  const place = (m: number) => Object.assign(boar, out(PINNED_M - m, BOAR_CENTER_M));
  const run = (frames: number) => { for (let i = 0; i < frames; i++) camera(fight, FRAME_TIME); };
  const head = (y: number) => { const m = Math.hypot(boar.x, boar.z) + BOAR_HEAD_AHEAD_M; return out(m, y); };
  const me = world.require(self, Body).pos;
  /** You at `a2` round the wall, the boar `m` in front of you there (in place: moved, not respawned). */
  const stand = (a2: number, m: number) => {
    Object.assign(me, { x: Math.sin(a2) * PINNED_M, z: Math.cos(a2) * PINNED_M });
    Object.assign(boar, { x: Math.sin(a2) * (PINNED_M - m), z: Math.cos(a2) * (PINNED_M - m) });
  };
  return { view, run, place, head, me, stand };
}

/** Up the frame as a share of the half height (-1 the bottom edge). */
function upOnFrame(view: ArenaView, p: Vec3): number {
  const f = { x: view.at.x - view.eye.x, y: view.at.y - view.eye.y, z: view.at.z - view.eye.z };
  const fl = Math.hypot(f.x, f.y, f.z), fw = { x: f.x / fl, y: f.y / fl, z: f.z / fl };
  const rl = Math.hypot(fw.z, fw.x), right = { x: fw.z / rl, y: 0, z: -fw.x / rl };
  const up = { x: right.z * fw.y, y: right.x * fw.z - right.z * fw.x, z: -right.x * fw.y };
  const d = { x: p.x - view.eye.x, y: p.y - view.eye.y, z: p.z - view.eye.z };
  const depth = d.x * fw.x + d.y * fw.y + d.z * fw.z;
  if (depth <= 1e-6) return -Infinity;
  return (d.x * up.x + d.y * up.y + d.z * up.z) / depth / Math.tan(view.fovRad / 2);
}

describe("backed to the wall, a boar pressed in close", () => {
  // The lifted view looked straight down on its back; tipping the look down onto it (tried, ba6507bc) read worse, all
  // hide. The eye steps out beside you along the wall instead, at shoulder height (wallBeast.ts).
  test("a boar 0.9 to 1.6 m in front, 8 spots round the wall: its snout and brow on screen, over the foe's bar", () => {
    for (const boarM of [0.9, 1.0, 1.24, 1.4, 1.6]) {
      for (let k = 0; k < 8; k++) {
        const s = pinnedBoar((k / 8) * 2 * Math.PI, boarM);
        s.run(240);
        for (const y of [BOAR_SNOUT_M, BOAR_BROW_M]) {
          const up = upOnFrame(s.view, s.head(y));
          assert.ok(up >= LOWEST && up <= 1, `boar ${boarM} m, spot ${k}, ${y} m up: at ${up.toFixed(2)} of the frame`);
        }
      }
    }
  });

  test("the eye steps out beside you, at about shoulder height, inside the arena; not over your head", () => {
    for (let k = 0; k < 8; k++) {
      const s = pinnedBoar((k / 8) * 2 * Math.PI, 1.24);
      s.run(240);
      const flat = Math.hypot(s.view.eye.x - s.me.x, s.view.eye.z - s.me.z);
      assert.ok(flat > 0.9, `spot ${k}: ${flat.toFixed(2)} m out beside you`);
      assert.ok(s.view.eye.y > 1.4 && s.view.eye.y < 2.1, `spot ${k}: eye ${s.view.eye.y.toFixed(2)} m up`);
      assert.ok(Math.hypot(s.view.eye.x, s.view.eye.z) <= RADIUS_M - 0.15 + 1e-6, `spot ${k}: inside the wall`);
    }
  });

  // Walking and swings follow the lock's way (aim.ts walkYaw): a look turned far from it makes W walk across the screen
  // and a left swing read as a swing at the lens. The beside view looked no more than 45° off the way to the boar, but
  // left your fighter half off the frame's left edge; to bring your head and shoulders in, it now turns toward you only
  // as far as it must (wallEdge.ts besideLook), up to about 66° off at 1.2 m.
  test("the beside view looks within 70° of the way to the boar, every spot and distance in reach of it", () => {
    for (const boarM of [1.2, 1.4, 1.6, 2.0, 2.3]) {
      for (let k = 0; k < 8; k++) {
        const s = pinnedBoar((k / 8) * 2 * Math.PI, boarM);
        s.run(240);
        const boar = s.head(0);
        const lx = s.view.at.x - s.view.eye.x, lz = s.view.at.z - s.view.eye.z;
        const wx = boar.x - s.me.x, wz = boar.z - s.me.z;
        const off = Math.acos((lx * wx + lz * wz) / Math.hypot(lx, lz) / Math.hypot(wx, wz)) * 180 / Math.PI;
        assert.ok(off <= 70, `boar ${boarM} m, spot ${k}: the look ${off.toFixed(1)}° off the way to it`);
      }
    }
  });

  test("the line from the eye to the boar's snout passes clear of your body: beside it, or over your head", () => {
    // The fight keeps a boar's middle 1.2 m from yours; pressed in, its drawn snout stops at your body (snoutRoom.ts).
    for (const boarM of [1.2, 1.4, 1.6]) {
      for (let k = 0; k < 8; k++) {
        const s = pinnedBoar((k / 8) * 2 * Math.PI, boarM);
        s.run(240);
        const a = (k / 8) * 2 * Math.PI, e = s.view.eye;
        const snout = { x: Math.sin(a) * (PINNED_M - 0.38), y: BOAR_SNOUT_M, z: Math.cos(a) * (PINNED_M - 0.38) };
        // Along the line from the eye to within 0.2 m of the snout (pressed in, the snout touches you): never inside your
        // body (0.35 m round) under your drawn head's top (about 1.75 m up).
        const dx = snout.x - e.x, dy = snout.y - e.y, dz = snout.z - e.z, n = Math.hypot(dx, dy, dz);
        for (let t = 0; t <= 1 - 0.2 / n; t += 0.01) {
          const flat = Math.hypot(e.x + dx * t - s.me.x, e.z + dz * t - s.me.z), up = e.y + dy * t;
          assert.ok(flat >= 0.35 || up >= 1.8, `boar ${boarM} m, spot ${k}: the line goes through you ${up.toFixed(2)} m up`);
        }
      }
    }
  });

  // The beside view goes by the room the wall leaves behind you, not by the foe's distance (wallEdge.ts).
  test("the boar standing back past 3.2 m for a while: the eye stays out beside you, no bob back up", () => {
    const s = pinnedBoar(0.7, 1.24);
    s.run(240);
    s.place(4);
    s.run(120);
    const flat = Math.hypot(s.view.eye.x - s.me.x, s.view.eye.z - s.me.z);
    assert.ok(flat > 0.9 && s.view.eye.y < 2.1, `still beside you: ${flat.toFixed(2)} m off, ${s.view.eye.y.toFixed(2)} m up`);
  });

  test("walking along the wall with the boar away, then it comes in again: the eye starts beside you, no glide across", () => {
    // The beside view kept where its eye and its look last were till a frame where its share was already 0, which never
    // came: back in, the eye glided over from its old spot, once 18 m off, and the look turned 55-96° off the lock.
    const s = pinnedBoar(0.7, 1.24);
    s.run(240);
    let most = 0, was = { ...s.view.eye };
    const step = () => {
      s.run(1);
      most = Math.max(most, Math.hypot(s.view.eye.x - was.x, s.view.eye.y - was.y, s.view.eye.z - was.z));
      was = { ...s.view.eye };
    };
    s.place(6);
    for (let i = 0; i < 120; i++) step();
    most = 0;
    // 12.5 m along the wall at about 4 m a second, the boar 6 m in front, then it steps in to 1.24 m.
    for (let i = 0; i <= 180; i++) { s.stand(0.7 + (0.8 * i) / 180, 6); step(); }
    for (let i = 0; i <= 18; i++) { s.stand(1.5, 6 - (4.76 * i) / 18); step(); }
    for (let i = 0; i < 120; i++) step();
    assert.ok(most <= 0.2, `the eye moved ${most.toFixed(2)} m in a frame`);
    const flat = Math.hypot(s.view.eye.x - s.me.x, s.view.eye.z - s.me.z);
    assert.ok(flat < 1.6 && s.view.eye.y < 2.1, `the eye ${flat.toFixed(2)} m from you, ${s.view.eye.y.toFixed(2)} m up`);
  });

  test("a boar charging in and backing off: the look never turns past the cap, never bobs", () => {
    const s = pinnedBoar(1.9, 4);
    s.run(120);
    const dir = () => {
      const f = { x: s.view.at.x - s.view.eye.x, y: s.view.at.y - s.view.eye.y, z: s.view.at.z - s.view.eye.z };
      const n = Math.hypot(f.x, f.y, f.z);
      return { x: f.x / n, y: f.y / n, z: f.z / n };
    };
    let most = 0;
    const step = () => {
      const was = dir();
      s.run(1);
      const now = dir();
      most = Math.max(most, Math.acos(Math.min(1, was.x * now.x + was.y * now.y + was.z * now.z)));
    };
    // A charge from 4 m to 1 m in a fifth of a second, a pause, a back-off, then in and out once a second.
    for (let i = 0; i <= 12; i++) { s.place(4 - (3 * i) / 12); step(); }
    for (let i = 0; i < 60; i++) step();
    for (let i = 0; i <= 30; i++) { s.place(1 + (2 * i) / 30); step(); }
    for (let i = 0; i < 240; i++) { s.place(1.6 - 0.6 * Math.cos((i / 60) * 2 * Math.PI)); step(); }
    assert.ok(most <= CAMERA_SWING.maxTurnRadPerSec * FRAME_TIME + 1e-6, `the look turned ${(most * 180 / Math.PI).toFixed(2)}° in a frame`);
  });
});
