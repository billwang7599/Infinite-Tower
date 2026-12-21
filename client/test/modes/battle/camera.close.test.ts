import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { Body, Player, World, type Entity, type Vec3 } from "@infinite-tower/shared";
import type { Fight } from "@infinite-tower/shared/fight";
import { LocalPlayer } from "../../../src/modes/components.js";
import { Blend, type BattleContext } from "../../../src/modes/battle/context.js";
import { arenaCamera, CAMERA_VIEWS, type ArenaView, type CameraTuning } from "../../../src/modes/battle/camera.js";
import { playerDoing } from "../../fixtures/players.js";

// Aiming at a locked foe pressed up against you (closer than about a metre and a half) puts the crosshair on it.

const DEG = Math.PI / 180;
const FRAME_TIME = 1 / 60;
const CENTER_HEIGHT_M = 0.9;
const CLOSE = CAMERA_VIEWS.close;
/** Pressed against you: a Kobold's body touches yours at about 0.75 m; a shove can bring it nearer. */
const PRESSED_M = [0.6, 0.8, 1, 1.2, 1.4];

function arena(me: Vec3, foe: Vec3) {
  const world = new World();
  const add = (pos: Vec3): Entity => {
    const e = world.spawn();
    world.add(e, Body, { pos, vel: { x: 0, y: 0, z: 0 }, centerHeight: CENTER_HEIGHT_M, collider: 0 });
    return e;
  };
  const meE = add(me);
  world.add(meE, LocalPlayer, true);
  world.add(meE, Player, playerDoing("none", 0));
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
  return { ctx, fight, view, foePos: world.require(lock, Body).pos };
}

function settled(tuning: CameraTuning, gapM: number, aiming = false) {
  const me = { x: 0, y: CENTER_HEIGHT_M, z: -gapM }, foe = { x: 0, y: CENTER_HEIGHT_M, z: 0 };
  const a = arena(me, foe), camera = arenaCamera(a.ctx, tuning);
  for (let i = 0; i < 240; i++) camera(a.fight, FRAME_TIME);
  if (aiming) {
    a.ctx.freeCamera = "aim";
    for (let i = 0; i < 240; i++) camera(a.fight, FRAME_TIME);
  }
  return { ...a, camera, me, foe };
}

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Signed, flat, in radians from the view's middle (the crosshair): below zero is left of it. */
const flatOff = (view: ArenaView, p: Vec3) =>
  wrap(Math.atan2(view.at.x - view.eye.x, view.at.z - view.eye.z) - Math.atan2(p.x - view.eye.x, p.z - view.eye.z));

describe("aiming at a locked foe pressed against you (a drawn bow, a chant)", () => {
  test("the crosshair is on it", () => {
    for (const gapM of PRESSED_M) {
      const { view, foe } = settled(CLOSE, gapM, true);
      const off = flatOff(view, foe);
      assert.ok(Math.abs(off) < 1 * DEG, `${gapM} m: the crosshair ${(off / DEG).toFixed(1)}° off the foe`);
    }
  });

  test("it walks in close through the draw and the crosshair stays on it, the view turning smoothly", () => {
    const { ctx, fight, view, camera, foePos, me } = settled(CLOSE, 3, true);
    let last = view.yaw;
    for (let i = 0; i < 120; i++) {
      const t = (i + 1) / 120, way = -40 * DEG * t, d = 3 - 2.4 * t;
      Object.assign(foePos, { x: me.x + Math.sin(way) * d, z: me.z + Math.cos(way) * d });
      camera(fight, FRAME_TIME);
      assert.ok(Math.abs(flatOff(view, foePos)) < 2 * DEG, `frame ${i}: ${(flatOff(view, foePos) / DEG).toFixed(1)}° off`);
      assert.ok(Math.abs(wrap(view.yaw - last)) < 6 * DEG, `frame ${i}: turned ${(view.yaw - last) / DEG}°`);
      last = view.yaw;
    }
    assert.equal(ctx.freeCamera, "aim");
  });

  test("the crosshair's line passes clear of your own body", () => {
    for (const gapM of PRESSED_M) {
      const { view, me } = settled(CLOSE, gapM, true);
      // Where the line through the frame's middle passes you, flat: how far from your middle.
      const lx = view.at.x - view.eye.x, lz = view.at.z - view.eye.z, l = Math.hypot(lx, lz);
      const miss = Math.abs((me.x - view.eye.x) * lz - (me.z - view.eye.z) * lx) / l;
      assert.ok(miss > 0.35, `${gapM} m: the crosshair's line ${miss.toFixed(2)} m from your middle`);
    }
  });

  // How quickly the lock takes the view back is the lock's own turn rate (as after any turn of your own while aiming).
  test("let go, it goes back to the locked framing", () => {
    const { ctx, fight, view, camera } = settled(CLOSE, 0.8, true);
    ctx.freeCamera = null;
    for (let i = 0; i < 240; i++) camera(fight, FRAME_TIME);
    const locked = settled(CLOSE, 0.8).view;
    for (const axis of ["x", "y", "z"] as const) assert.ok(Math.abs(view.eye[axis] - locked.eye[axis]) < 0.01, axis);
  });
});
