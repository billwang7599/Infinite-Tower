import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { Body, World, type Entity, type Vec3 } from "@infinite-tower/shared";
import type { Fight } from "@infinite-tower/shared/fight";
import { LocalPlayer } from "../../../src/modes/components.js";
import { Blend, type BattleContext } from "../../../src/modes/battle/context.js";
import { arenaCamera, CAMERA_SWING, CAMERA_VIEWS, type ArenaView } from "../../../src/modes/battle/camera.js";
import { SIDESTEP, sidestepNeed } from "../../../src/modes/battle/sidestep.js";

// Circling a locked wolf, it darts in and out: from a few metres it lunges in to your side and goes round you as fast
// as the view may turn, then springs back out. The turn can't keep up then (the way to it swings round past the turn
// cap), so the view's lag must not leave it behind your head: the eye steps out to your right instead (sidestep.ts).
// The paths follow the browser's recording on n-trial4 (the way to the wolf turned at about 115°/s at 4.5 m, up to
// 430°/s in a shallow dart and 640°/s in a deep one).

const DEG = Math.PI / 180;
const FRAME_TIME = 1 / 60;
const CENTER_HEIGHT_M = 0.9;
const CLOSE = CAMERA_VIEWS.close;
/** The browser check's "hidden": within this (flat, on screen) of your middle, with the foe within `HIDDEN_WITHIN_M`. */
const HIDDEN_RAD = 7 * DEG;
const HIDDEN_WITHIN_M = 4;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const smooth = (t: number) => t * t * (3 - 2 * t);

/** One stretch of a path: how far off the foe is from start to end, and how fast you go round it (m/s, sideways). */
interface Leg { seconds: number; fromM: number; toM: number; sideMps: [number, number] }

const DEEP: Leg[] = [
  { seconds: 1.2, fromM: 4.5, toM: 4.5, sideMps: [9, 9] },
  { seconds: 0.15, fromM: 4.5, toM: 0.95, sideMps: [9, 10] },
  { seconds: 0.4, fromM: 0.95, toM: 0.95, sideMps: [6, 6] },
  { seconds: 0.35, fromM: 0.95, toM: 4.5, sideMps: [6, 9] },
  { seconds: 0.6, fromM: 4.5, toM: 4.5, sideMps: [9, 9] },
];
const SHALLOW: Leg[] = [
  { seconds: 1.2, fromM: 4.5, toM: 4.5, sideMps: [9, 9] },
  { seconds: 0.25, fromM: 4.5, toM: 2.5, sideMps: [9, 18] },
  { seconds: 0.25, fromM: 2.5, toM: 4.5, sideMps: [18, 9] },
  { seconds: 0.6, fromM: 4.5, toM: 4.5, sideMps: [9, 9] },
];

function arena(me: Vec3, foe: Vec3) {
  const world = new World();
  const add = (pos: Vec3): Entity => {
    const e = world.spawn();
    world.add(e, Body, { pos, vel: { x: 0, y: 0, z: 0 }, centerHeight: CENTER_HEIGHT_M, collider: 0 });
    return e;
  };
  const self = add(me);
  world.add(self, LocalPlayer, true);
  const lock = add(foe);
  const view: ArenaView = {
    yaw: 0, pitch: CLOSE.lockPitchRad, fovRad: CLOSE.fovRad, eye: { x: 0, y: 0, z: 0 }, at: { x: 0, y: 0, z: 0 },
  };
  const ctx = {
    view, lock, freeCamera: null, blend: new Blend(),
    actions: { lookDelta: () => ({ dx: 0, dy: 0 }) },
    polled: {
      held: new Set(), pressed: [], flicks: [], move: { x: 0, z: 0 }, turn: 0, look: 0, dragging: false, zoom: 0,
    },
    settings: { camera: { get: () => ({ sensitivity: 1 }) } },
  } as unknown as BattleContext;
  const fight = { world, arena: { radius: 20 } } as unknown as Fight;
  return { ctx, fight, view, body: world.require(self, Body).pos };
}

/** Flat, signed, from the frame's middle (radians, right above zero). */
const onScreen = (view: ArenaView, p: Vec3) =>
  wrap(Math.atan2(p.x - view.eye.x, p.z - view.eye.z) - Math.atan2(view.at.x - view.eye.x, view.at.z - view.eye.z));

interface Frame { gap: number; reach: number; turned: number; swing: number }

/** Run `legs` round the wolf at the origin, `way` +1 left (A) or -1 right (D); every frame after the first second. */
function run(legs: Leg[], way: 1 | -1): Frame[] {
  const foe = { x: 0, y: CENTER_HEIGHT_M, z: 0 };
  const a = arena({ x: 0, y: CENTER_HEIGHT_M, z: -legs[0]!.fromM }, foe);
  const camera = arenaCamera(a.ctx, CLOSE);
  for (let i = 0; i < 240; i++) camera(a.fight, FRAME_TIME);
  const frames: Frame[] = [];
  let angle = 0, i = 0;
  for (const leg of legs) {
    const n = Math.round(leg.seconds / FRAME_TIME);
    for (let k = 1; k <= n; k++, i++) {
      const t = smooth(k / n), reach = leg.fromM + (leg.toM - leg.fromM) * t;
      angle += (way * (leg.sideMps[0] + (leg.sideMps[1] - leg.sideMps[0]) * t) * FRAME_TIME) / reach;
      const yaw = a.view.yaw, rel = { x: a.view.eye.x - a.body.x, z: a.view.eye.z - a.body.z };
      Object.assign(a.body, { x: -Math.sin(angle) * reach, z: -Math.cos(angle) * reach });
      camera(a.fight, FRAME_TIME);
      const swing = Math.hypot(a.view.eye.x - a.body.x - rel.x, a.view.eye.z - a.body.z - rel.z);
      if (i >= 60) frames.push({ gap: onScreen(a.view, foe) - onScreen(a.view, a.body), reach, turned: Math.abs(wrap(a.view.yaw - yaw)), swing });
    }
  }
  return frames;
}

const closest = (frames: Frame[]) => Math.min(...frames.filter((f) => f.reach <= HIDDEN_WITHIN_M).map((f) => Math.abs(f.gap)));
const hidden = (frames: Frame[]) => frames.filter((f) => f.reach <= HIDDEN_WITHIN_M && Math.abs(f.gap) < HIDDEN_RAD).length;

describe("circling a locked wolf as it darts in and out, the close view keeps it clear of your head", () => {
  for (const way of [-1, 1] as const) {
    const side = way < 0 ? "right (D)" : "left (A)";
    test(`a shallow dart, circling ${side}: never behind your head`, () => {
      const frames = run(SHALLOW, way), n = hidden(frames);
      assert.equal(n, 0, `hidden in ${n}/${frames.length} frames (closest ${(closest(frames) / DEG).toFixed(1)}°)`);
    });
  }

  test("a deep dart to your side, circling left (A): never behind your head", () => {
    const frames = run(DEEP, 1), n = hidden(frames);
    assert.equal(n, 0, `hidden in ${n}/${frames.length} frames (closest ${(closest(frames) / DEG).toFixed(1)}°)`);
  });

  test("a deep dart to your side, circling right (D): only its first instant, and never right behind your head", () => {
    // The lunge swings the way to it round faster than any turn under the cap, and the eye steps out a frame behind
    // where it is: for a moment the foe passes close beside your head (the camera alone left it 15 frames, 1.3° off).
    const frames = run(DEEP, -1), n = hidden(frames);
    assert.ok(n <= 6, `hidden in ${n}/${frames.length} frames`);
    assert.ok(closest(frames) >= 4 * DEG, `came within ${(closest(frames) / DEG).toFixed(1)}° of your middle`);
  });

  test("the view still turns no faster than the cap, and the eye swings no faster than its own and the step's", () => {
    const turnCap = CAMERA_SWING.maxTurnRadPerSec * FRAME_TIME, swingCap = CAMERA_SWING.maxEyeSwingMPerSec * FRAME_TIME;
    // Stepped out, a turn at the cap sweeps the eye round a wider orbit, and the step adds its own pace; the dart's
    // pace alone already carries the eye a few centimetres past the swing cap (the follow's lag).
    const steppedOrbitM = Math.hypot(CLOSE.distanceM, CLOSE.sideM + CLOSE.nearSideM + SIDESTEP.mostM);
    const swingMost = Math.max(swingCap, turnCap * steppedOrbitM) + SIDESTEP.outMPerSec * FRAME_TIME + 0.05;
    for (const legs of [DEEP, SHALLOW]) {
      for (const way of [-1, 1] as const) {
        for (const [i, f] of run(legs, way).entries()) {
          assert.ok(f.turned <= turnCap + 1e-9, `frame ${i}: turned ${(f.turned / DEG).toFixed(2)}°`);
          assert.ok(f.swing <= swingMost + 1e-9, `frame ${i}: the eye swung ${f.swing.toFixed(3)} m`);
        }
      }
    }
  });

  test("circling steadily a few metres off, nothing shifts: the foe sits where it always did", () => {
    // The sidestep is only for a foe about to go behind your head; a steady circle at 4.5 m keeps the usual framing.
    const steady: Leg[] = [{ seconds: 3, fromM: 4.5, toM: 4.5, sideMps: [9, 9] }];
    for (const way of [-1, 1] as const) {
      const gaps = run(steady, way).slice(60).map((f) => f.gap);
      const spread = Math.max(...gaps) - Math.min(...gaps);
      assert.ok(spread < 1 * DEG, `${way}: the foe wandered ${(spread / DEG).toFixed(1)}° across the frame`);
    }
  });
});

describe("how far the eye steps out", () => {
  const me = { x: 0, y: 0, z: 0 }, eye = { x: 0.65, y: 0, z: -2.1 };

  test("none for a foe already clear right of you, one behind you, or one plainly on your left", () => {
    assert.equal(sidestepNeed(eye, me, { x: 1.5, y: 0, z: 2 }, 0, 0), 0);
    assert.equal(sidestepNeed(eye, me, { x: 0, y: 0, z: -1 }, 0, 0), 0);
    assert.equal(sidestepNeed(eye, me, { x: -2, y: 0, z: 1 }, 0, 0), 0);
  });

  test("a foe straight beyond you from the eye: just far enough to clear it, never past the most", () => {
    // On the line from the eye through you, 1 m past you.
    const foe = { x: -0.65 / 2.1, y: 0, z: 1 };
    const need = sidestepNeed(eye, me, foe, 0, 0);
    assert.ok(need > 0 && need <= SIDESTEP.mostM, `stepped ${need} m`);
    const stepped = { ...eye, x: eye.x + need };
    const gap = Math.atan2(foe.x - stepped.x, foe.z - stepped.z) - Math.atan2(me.x - stepped.x, me.z - stepped.z);
    if (need < SIDESTEP.mostM) assert.ok(Math.abs(gap - SIDESTEP.wantRad) < 0.2 * DEG, `${(gap / DEG).toFixed(2)}° clear`);
    // Asked again from where it now stands, the answer is the same.
    assert.ok(Math.abs(sidestepNeed(stepped, me, foe, 0, need) - need) < 1e-3);
  });
});
