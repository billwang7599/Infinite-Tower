import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { Body, Player, World, type Entity, type Vec3 } from "@infinite-tower/shared";
import type { Fight } from "@infinite-tower/shared/fight";
import { LocalPlayer } from "../../../src/modes/components.js";
import { Blend, type BattleContext } from "../../../src/modes/battle/context.js";
import { arenaCamera, CAMERA_VIEWS, cameraTuning, insideSelf, type ArenaView, type CameraTuning } from "../../../src/modes/battle/camera.js";
import { lockYaw } from "../../../src/modes/battle/lock.js";
import { playerDoing } from "../../fixtures/players.js";

// A locked foe pressed up against you (closer than about a metre and a half): the close view keeps it readable, and
// aiming puts the crosshair on it.

const DEG = Math.PI / 180;
const FRAME_TIME = 1 / 60;
const CENTER_HEIGHT_M = 0.9;
const HEAD_ABOVE_CENTER_M = 0.75;
const CLOSE = CAMERA_VIEWS.close;
const FP = CAMERA_VIEWS.fp;
const ASPECT = 16 / 9;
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

/** Signed, as a share of the way from the frame's middle to its edge: x below zero is left, y below zero is under. */
function onScreen(view: ArenaView, p: Vec3) {
  const f = { x: view.at.x - view.eye.x, y: view.at.y - view.eye.y, z: view.at.z - view.eye.z };
  const fl = Math.hypot(f.x, f.y, f.z), fwd = { x: f.x / fl, y: f.y / fl, z: f.z / fl };
  const rl = Math.hypot(fwd.z, fwd.x), right = { x: fwd.z / rl, y: 0, z: -fwd.x / rl };
  const up = { x: -right.z * fwd.y, y: right.z * fwd.x - right.x * fwd.z, z: right.x * fwd.y };
  const d = { x: p.x - view.eye.x, y: p.y - view.eye.y, z: p.z - view.eye.z };
  const depth = d.x * fwd.x + d.y * fwd.y + d.z * fwd.z, half = Math.tan(view.fovRad / 2);
  return {
    x: (d.x * right.x + d.z * right.z) / depth / (half * ASPECT),
    y: (d.x * up.x + d.y * up.y + d.z * up.z) / depth / half,
  };
}

describe("locked, a foe pressed against you in the close view", () => {
  test("it stands clear right of your head, not hidden behind it", () => {
    for (const gapM of PRESSED_M) {
      const { view, me, foe } = settled(CLOSE, gapM);
      const head = { ...me, y: me.y + HEAD_ABOVE_CENTER_M };
      const apart = -flatOff(view, foe) - -flatOff(view, head);
      assert.ok(apart > 0.15, `${gapM} m: the foe only ${(apart / DEG).toFixed(1)}° right of your head`);
    }
  });

  test("it stands whole in the frame, head to feet, and your eye is out of your head", () => {
    for (const gapM of PRESSED_M) {
      const { view, me, foe } = settled(CLOSE, gapM);
      assert.ok(!insideSelf(view.eye, me), `${gapM} m: in your head`);
      for (const y of [0, 2 * CENTER_HEIGHT_M]) {
        const at = onScreen(view, { ...foe, y });
        assert.ok(Math.abs(at.x) < 0.6 && Math.abs(at.y) < 0.85, `${gapM} m, foe at ${y} m: ${JSON.stringify(at)}`);
      }
    }
  });

  test("further off, the framing is the open one: no turn", () => {
    const { view, me, foe } = settled(CLOSE, 4);
    assert.ok(Math.abs(wrap(view.yaw - lockYaw(me, foe)!)) < 1e-3, `turned ${view.yaw / DEG}°`);
  });

  test("walking in to it and back out, the view swings over with no jump", () => {
    const a = arena({ x: 0, y: CENTER_HEIGHT_M, z: -4 }, { x: 0, y: CENTER_HEIGHT_M, z: 0 });
    const camera = arenaCamera(a.ctx, CLOSE), me = a.fight.world.require(a.fight.world.first(LocalPlayer)![0], Body).pos;
    for (let i = 0; i < 240; i++) camera(a.fight, FRAME_TIME);
    let last = a.view.yaw, lastEye = { ...a.view.eye };
    for (let i = 0; i < 240; i++) {
      // Walking pace, in to 0.6 m and back.
      me.z = -0.6 - 3.4 * Math.abs(Math.cos((i / 240) * Math.PI));
      camera(a.fight, FRAME_TIME);
      assert.ok(Math.abs(wrap(a.view.yaw - last)) < 1.5 * DEG, `frame ${i}: turned ${(a.view.yaw - last) / DEG}°`);
      const step = Math.hypot(a.view.eye.x - lastEye.x, a.view.eye.z - lastEye.z);
      assert.ok(step < 0.1, `frame ${i}: the eye jumped ${step} m`);
      last = a.view.yaw;
      lastEye = { ...a.view.eye };
    }
  });

  test("cam.nearturn sets the turn in degrees; 0 looks straight at it", () => {
    assert.ok(Math.abs(cameraTuning("?cam.nearturn=12").nearTurnRad - 12 * DEG) < 1e-9);
    const { view, me, foe } = settled(cameraTuning("?cam.nearturn=0"), 0.8);
    assert.ok(Math.abs(wrap(view.yaw - lockYaw(me, foe)!)) < 1e-3, `turned ${view.yaw / DEG}°`);
  });

  test("first person and the dev presets keep looking straight at it", () => {
    for (const tuning of [FP, cameraTuning("?cam=shoulder"), cameraTuning("?cam=high")]) {
      const { view, me, foe } = settled(tuning, 0.8);
      assert.ok(Math.abs(wrap(view.yaw - lockYaw(me, foe)!)) < 1e-3, `turned ${view.yaw / DEG}°`);
    }
  });
});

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
