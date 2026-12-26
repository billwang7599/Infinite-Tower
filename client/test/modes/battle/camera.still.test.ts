import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { Body, World, type Entity, type Vec3 } from "@infinite-tower/shared";
import type { Fight } from "@infinite-tower/shared/fight";
import { LocalPlayer } from "../../../src/modes/components.js";
import { Blend, type BattleContext } from "../../../src/modes/battle/context.js";
import { arenaCamera, CAMERA_VIEWS, type ArenaView } from "../../../src/modes/battle/camera.js";

// A frame can take no time at all (two frames on one clock tick: the loop passes dt = 0). The locked view must come
// through it whole: once its eye is NaN the arena draws all white, and stays so for every later fight on the page.

const FRAME_TIME = 1 / 60;
const CENTER_HEIGHT_M = 0.9;

function fightOf(me: Vec3, foe: Vec3) {
  const world = new World();
  const add = (pos: Vec3): Entity => {
    const e = world.spawn();
    world.add(e, Body, { pos, vel: { x: 0, y: 0, z: 0 }, centerHeight: CENTER_HEIGHT_M, collider: 0 });
    return e;
  };
  const self = add(me);
  world.add(self, LocalPlayer, true);
  const lock = add(foe);
  return { fight: { world, arena: { radius: 20 } } as unknown as Fight, lock, body: world.require(lock, Body).pos };
}

function setup(view: ArenaView, lock: Entity) {
  return {
    view, lock, freeCamera: null, blend: new Blend(),
    actions: { lookDelta: () => ({ dx: 0, dy: 0 }) },
    polled: {
      held: new Set(), pressed: [], flicks: [], move: { x: 0, z: 0 }, turn: 0, look: 0, dragging: false, zoom: 0,
    },
    settings: { camera: { get: () => ({ sensitivity: 1 }) } },
  } as unknown as BattleContext;
}

const finite = (v: Vec3) => [v.x, v.y, v.z].every(Number.isFinite);

describe("a frame that takes no time", () => {
  for (const [name, tuning] of Object.entries(CAMERA_VIEWS)) {
    test(`leaves the ${name} view's eye where it was, locked on a foe`, () => {
      const view: ArenaView = {
        yaw: 0.4, pitch: tuning.lockPitchRad, fovRad: tuning.fovRad, eye: { x: 0, y: 0, z: 0 }, at: { x: 0, y: 0, z: 0 },
      };
      const { fight, lock, body } = fightOf({ x: 0, y: CENTER_HEIGHT_M, z: -6 }, { x: 1, y: CENTER_HEIGHT_M, z: -3 });
      const ctx = setup(view, lock);
      const camera = arenaCamera(ctx, tuning);
      for (let i = 0; i < 30; i++) camera(fight, FRAME_TIME);
      camera(fight, 0);
      assert.ok(finite(view.eye) && finite(view.at) && Number.isFinite(view.yaw), JSON.stringify(view));
      // The foe moves on: the view follows it again.
      body.x = 3;
      for (let i = 0; i < 30; i++) camera(fight, FRAME_TIME);
      assert.ok(finite(view.eye) && finite(view.at) && Number.isFinite(view.yaw), JSON.stringify(view));
    });
  }
});
