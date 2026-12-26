import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { Body, World, type Entity, type Vec3 } from "@infinite-tower/shared";
import type { Fight } from "@infinite-tower/shared/fight";
import { LocalPlayer } from "../../../src/modes/components.js";
import { Blend, type BattleContext } from "../../../src/modes/battle/context.js";
import { arenaCamera, CAMERA_VIEWS, CAMERA_SWING, pressedShare, type ArenaView } from "../../../src/modes/battle/camera.js";

// Circling the locked foe (A or D held), the view's turn trails the foe's way round: that lag must not carry the foe
// in behind your head on either side (the over-the-shoulder framing holds while you circle).

const DEG = Math.PI / 180;
const FRAME_TIME = 1 / 60;
const CENTER_HEIGHT_M = 0.9;
const CLOSE = CAMERA_VIEWS.close;
/** A run, sideways round the foe (the browser measured about 6 m/s). */
const RUN_MPS = 6;
/** Within this (flat, on screen) of your middle, the locked foe is behind your head: the audit's "hidden". */
const HIDDEN_RAD = 7 * DEG;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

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

/**
 * Circle the foe at the origin `radiusM` off, `way` +1 left (A) or -1 right (D), for `seconds`; `each` sees every frame
 * after the first second (the turn has caught up by then).
 */
function circle(radiusM: number, way: 1 | -1, seconds: number, each: (view: ArenaView, me: Vec3, foe: Vec3, i: number) => void) {
  const foe = { x: 0, y: CENTER_HEIGHT_M, z: 0 };
  const a = arena({ x: 0, y: CENTER_HEIGHT_M, z: -radiusM }, foe);
  const camera = arenaCamera(a.ctx, CLOSE);
  for (let i = 0; i < 240; i++) camera(a.fight, FRAME_TIME);
  let angle = 0;
  const frames = Math.round(seconds / FRAME_TIME);
  for (let i = 0; i < frames; i++) {
    angle += (way * RUN_MPS * FRAME_TIME) / radiusM;
    Object.assign(a.body, { x: -Math.sin(angle) * radiusM, z: -Math.cos(angle) * radiusM });
    camera(a.fight, FRAME_TIME);
    if (i >= 60) each(a.view, a.body, foe, i);
  }
  return { ...a, camera, foe };
}

describe("circling the locked foe at a run, the close view keeps it beyond your shoulder", () => {
  for (const way of [1, -1] as const) {
    test(`${way > 0 ? "left (A)" : "right (D)"}: the foe never goes in behind your head`, () => {
      for (const radiusM of [1.5, 2, 2.5, 3]) {
        let closest = Infinity;
        circle(radiusM, way, 3, (view, me, foe) => {
          closest = Math.min(closest, onScreen(view, foe) - onScreen(view, me));
        });
        assert.ok(closest > HIDDEN_RAD + 1 * DEG, `${radiusM} m: the foe came within ${(closest / DEG).toFixed(1)}° of you`);
      }
    });
  }

  test("both ways frame alike: the foe sits about where it does standing still", () => {
    const gaps: number[] = [];
    for (const way of [1, -1] as const) {
      let sum = 0, n = 0;
      circle(2, way, 3, (view, me, foe) => { sum += onScreen(view, foe) - onScreen(view, me); n++; });
      gaps.push(sum / n);
    }
    assert.ok(Math.abs(gaps[0]! - gaps[1]!) < 5 * DEG, `left ${(gaps[0]! / DEG).toFixed(1)}°, right ${(gaps[1]! / DEG).toFixed(1)}°`);
  });

  test("the turn stays under the caps while circling, and stopping doesn't swing the view past the foe", () => {
    const turnCap = CAMERA_SWING.maxTurnRadPerSec * FRAME_TIME;
    for (const way of [1, -1] as const) {
      let last: number | null = null;
      const run = circle(2, way, 2, (view) => {
        if (last !== null) assert.ok(Math.abs(wrap(view.yaw - last)) <= turnCap + 1e-9);
        last = view.yaw;
      });
      // Stop: the view settles on the foe overshooting it by a few degrees at most (an instant stop from a run).
      // Settled, the view looks the close turn (pressedShare) left of the foe.
      const reach = Math.hypot(run.foe.x - run.body.x, run.foe.z - run.body.z);
      const toFoe = Math.atan2(run.foe.x - run.body.x, run.foe.z - run.body.z) - CLOSE.nearTurnRad * pressedShare(reach);
      let past = 0;
      for (let i = 0; i < 120; i++) {
        run.camera(run.fight, FRAME_TIME);
        // The way to the foe rises circling A and falls circling D; the view trails it, so past it is beyond it that way.
        past = Math.max(past, way * wrap(run.view.yaw - toFoe));
      }
      assert.ok(past < 4 * DEG, `${way}: swung ${(past / DEG).toFixed(1)}° past the foe on stopping`);
      assert.ok(Math.abs(wrap(run.view.yaw - toFoe)) < 0.5 * DEG, `${way}: settled ${(wrap(run.view.yaw - toFoe) / DEG).toFixed(1)}° off`);
    }
  });

  test("backing straight away from it, or it chasing you round as you back off, it stays beyond your shoulder", () => {
    // Straight back at a run, then backing off while it follows round you (the group fight's retreat), 2.3 m off.
    for (const sideways of [0, 1, -1]) {
      const foe = { x: 0, y: CENTER_HEIGHT_M, z: 0 };
      const a = arena({ x: 0, y: CENTER_HEIGHT_M, z: -2.3 }, foe);
      const camera = arenaCamera(a.ctx, CLOSE);
      for (let i = 0; i < 240; i++) camera(a.fight, FRAME_TIME);
      let closest = Infinity;
      for (let i = 0; i < 90; i++) {
        const way = Math.atan2(a.body.x - foe.x, a.body.z - foe.z), reach = Math.hypot(a.body.x - foe.x, a.body.z - foe.z);
        // Back off at a run; the foe keeps 2.3 m (it follows), going round you `sideways` at the same pace.
        const back = sideways === 0 ? RUN_MPS * FRAME_TIME : 0, round = (sideways * RUN_MPS * FRAME_TIME) / reach;
        Object.assign(a.body, { x: foe.x + Math.sin(way + round) * (reach + back), z: foe.z + Math.cos(way + round) * (reach + back) });
        camera(a.fight, FRAME_TIME);
        if (i >= 30) closest = Math.min(closest, onScreen(a.view, foe) - onScreen(a.view, a.body));
      }
      assert.ok(closest > HIDDEN_RAD + 1 * DEG, `${sideways}: the foe came within ${(closest / DEG).toFixed(1)}° of you`);
    }
  });
});
