import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { Body, World, type Entity, type Vec3 } from "@infinite-tower/shared";
import type { Fight } from "@infinite-tower/shared/fight";
import { LocalPlayer } from "../../../src/modes/components.js";
import { Blend, type BattleContext } from "../../../src/modes/battle/context.js";
import { arenaCamera, CAMERA_VIEWS, type ArenaView } from "../../../src/modes/battle/camera.js";

// Backed to the arena's wall, the view turning (the foe going round you, the lock moving on) shrinks the room behind
// you: the eye comes in quickly, but over a few frames, not in one; and it never goes out past the wall.

const DEG = Math.PI / 180;
const FRAME_TIME = 1 / 60;
const CENTER_HEIGHT_M = 0.9;
const RADIUS_M = 16;
/** Pressed to the wall as a body can stand (the browser: 15.63 m out in a 16 m arena). */
const PINNED_M = RADIUS_M - 0.37;
/** The eye may come into the wall's margin while it comes in, but never this near the wall itself. */
const WALL_CLEAR_M = 0.1;
/** The most the eye may come in toward you in one frame. */
const PULL_IN_MOST_M = 0.4;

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
    yaw: 0, pitch: 0, fovRad: 1, eye: { x: 0, y: 0, z: 0 }, at: { x: 0, y: 0, z: 0 },
  };
  const ctx = {
    view, lock, freeCamera: null, blend: new Blend(),
    actions: { lookDelta: () => ({ dx: 0, dy: 0 }) },
    polled: {
      held: new Set(), pressed: [], flicks: [], move: { x: 0, z: 0 }, turn: 0, look: 0, dragging: false, zoom: 0,
    },
    settings: { camera: { get: () => ({ sensitivity: 1 }) } },
  } as unknown as BattleContext;
  const fight = { world, arena: { radius: RADIUS_M } } as unknown as Fight;
  return { ctx, fight, view, me: world.require(self, Body).pos, foe: world.require(lock, Body).pos };
}

const flatOff = (view: ArenaView, me: Vec3) => Math.hypot(view.eye.x - me.x, view.eye.z - me.z);

describe("pinned to the wall, a turn brings the eye in over a few frames", () => {
  // You stand on the arena's -z edge; facing +z is facing the middle, ±90° along the wall. The foe starts half toward
  // the wall (the view's back toward the middle, with room) and goes round till it's along the wall (no room behind).
  for (const way of [1, -1] as const) {
    test(`the foe goes round you ${way > 0 ? "on your right" : "on your left"} from half toward the wall to along it`, () => {
      const me = { x: 0, y: CENTER_HEIGHT_M, z: -PINNED_M };
      const at = (deg: number) => ({ x: me.x + Math.sin(deg * DEG) * 1.6, y: CENTER_HEIGHT_M, z: me.z + Math.cos(deg * DEG) * 1.6 });
      const a = arena(me, at(way * 150));
      const camera = arenaCamera(a.ctx, CAMERA_VIEWS.close);
      for (let i = 0; i < 240; i++) camera(a.fight, FRAME_TIME);
      // Half toward the wall, the eye has already begun to step out beside you (wallEdge.ts), a little nearer.
      assert.ok(flatOff(a.view, a.me) > 1.2, `starts out away from you: ${flatOff(a.view, a.me)} m`);
      let mostIn = 0, deg = 150, last = flatOff(a.view, a.me);
      // About the browser's pace: 1.4° a frame, round to along the wall and a little past.
      while (deg > 80) {
        deg -= 1.4;
        Object.assign(a.foe, at(way * deg));
        camera(a.fight, FRAME_TIME);
        const off = flatOff(a.view, a.me);
        mostIn = Math.max(mostIn, last - off);
        last = off;
        const out = Math.hypot(a.view.eye.x, a.view.eye.z);
        assert.ok(out <= RADIUS_M - WALL_CLEAR_M, `${deg.toFixed(1)}°: the eye ${out.toFixed(2)} m out, into the wall`);
      }
      assert.ok(mostIn <= PULL_IN_MOST_M, `the eye came in ${mostIn.toFixed(2)} m in one frame`);
    });
  }

  test("the lock moving on to a foe along the wall: in quickly, never in one frame, never into the wall", () => {
    const me = { x: 0, y: CENTER_HEIGHT_M, z: -(RADIUS_M - 1.5) };
    const a = arena(me, { x: me.x + 2.5, y: CENTER_HEIGHT_M, z: me.z });
    const other = a.fight.world.spawn();
    a.fight.world.add(other, Body, { pos: { x: me.x - 2.5, y: CENTER_HEIGHT_M, z: me.z + 0.2 }, vel: { x: 0, y: 0, z: 0 }, centerHeight: CENTER_HEIGHT_M, collider: 0 });
    const camera = arenaCamera(a.ctx, CAMERA_VIEWS.close);
    for (let i = 0; i < 240; i++) camera(a.fight, FRAME_TIME);
    a.ctx.lock = other;
    let mostIn = 0, last = flatOff(a.view, a.me);
    for (let i = 0; i < 120; i++) {
      camera(a.fight, FRAME_TIME);
      const off = flatOff(a.view, a.me);
      mostIn = Math.max(mostIn, last - off);
      last = off;
      assert.ok(Math.hypot(a.view.eye.x, a.view.eye.z) <= RADIUS_M - WALL_CLEAR_M, `frame ${i}: into the wall`);
    }
    assert.ok(mostIn <= PULL_IN_MOST_M, `the eye came in ${mostIn.toFixed(2)} m in one frame`);
  });

  // Aiming (a drawn bow) with your back to the wall: the wall has taken the eye's shoulder offset, so the aim must not
  // turn the view as if it were still out over your shoulder.
  test("aiming with your back to the wall, the crosshair stays on the locked foe, near or far", () => {
    for (const foeM of [2.5, 5, 8.9]) {
      const me = { x: 0, y: CENTER_HEIGHT_M, z: -PINNED_M };
      const a = arena(me, { x: 0.3, y: CENTER_HEIGHT_M, z: me.z + foeM });
      const camera = arenaCamera(a.ctx, CAMERA_VIEWS.close);
      for (let i = 0; i < 240; i++) camera(a.fight, FRAME_TIME);
      a.ctx.freeCamera = "aim";
      for (let i = 0; i < 60; i++) camera(a.fight, FRAME_TIME);
      const look = Math.atan2(a.view.at.x - a.view.eye.x, a.view.at.z - a.view.eye.z);
      const toFoe = Math.atan2(a.foe.x - a.view.eye.x, a.foe.z - a.view.eye.z);
      const off = Math.atan2(Math.sin(look - toFoe), Math.cos(look - toFoe));
      assert.ok(Math.abs(off) < 1 * DEG, `${foeM} m: the crosshair ${(off / DEG).toFixed(1)}° off the foe`);
    }
  });
});

