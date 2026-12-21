import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { Body, Player, PLAYER, World, type Entity, type Vec3 } from "@infinite-tower/shared";
import type { Fight } from "@infinite-tower/shared/fight";
import { LocalPlayer } from "../../../src/modes/components.js";
import { Blend, type BattleContext } from "../../../src/modes/battle/context.js";
import { arenaCamera, CAMERA_VIEWS, cameraTuning, insideSelf, type ArenaView } from "../../../src/modes/battle/camera.js";
import { playerDoing } from "../../fixtures/players.js";

// The close view's framing while aiming (a drawn bow, a chant) and through a dodge.

const DEG = Math.PI / 180;
const FRAME_TIME = 1 / 60;
const CENTER_HEIGHT_M = 0.9;
/** Your body seen from behind: about this far out from your middle, each side. */
const BODY_HALF_WIDTH_M = 0.3;
const HEAD_ABOVE_CENTER_M = 0.75;
const CLOSE = CAMERA_VIEWS.close;
const FP = CAMERA_VIEWS.fp;
const ASPECT = 16 / 9;

function arena(me: Vec3, foe: Vec3 | null, radiusM = 20) {
  const world = new World();
  const add = (pos: Vec3): Entity => {
    const e = world.spawn();
    world.add(e, Body, { pos, vel: { x: 0, y: 0, z: 0 }, centerHeight: CENTER_HEIGHT_M, collider: 0 });
    return e;
  };
  const meE = add(me);
  world.add(meE, LocalPlayer, true);
  const player = playerDoing("none", 0);
  world.add(meE, Player, player);
  const lock = foe ? add(foe) : null;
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
  const fight = { world, arena: { radius: radiusM } } as unknown as Fight;
  return { ctx, fight, view, player, body: world.require(meE, Body).pos };
}

/** Signed, as a share of the way from the frame's middle to its edge: below zero is left of the middle. */
function across(view: ArenaView, p: Vec3): number {
  const f = { x: view.at.x - view.eye.x, y: view.at.y - view.eye.y, z: view.at.z - view.eye.z };
  const fl = Math.hypot(f.x, f.y, f.z);
  const fwd = { x: f.x / fl, y: f.y / fl, z: f.z / fl };
  const rl = Math.hypot(fwd.z, fwd.x), right = { x: fwd.z / rl, y: 0, z: -fwd.x / rl };
  const d = { x: p.x - view.eye.x, y: p.y - view.eye.y, z: p.z - view.eye.z };
  const depth = d.x * fwd.x + d.y * fwd.y + d.z * fwd.z, side = d.x * right.x + d.z * right.z;
  return side / depth / (Math.tan(view.fovRad / 2) * ASPECT);
}

const eyeStep = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

describe("aiming in the close view (a drawn bow, a chant)", () => {
  const me = { x: 0, y: CENTER_HEIGHT_M, z: -3 }, foe = { x: 0, y: CENTER_HEIGHT_M, z: 0 };

  function aimed(tuning = CLOSE) {
    const a = arena({ ...me }, foe);
    const camera = arenaCamera(a.ctx, tuning);
    for (let i = 0; i < 240; i++) camera(a.fight, FRAME_TIME);
    a.ctx.freeCamera = "aim";
    for (let i = 0; i < 240; i++) camera(a.fight, FRAME_TIME);
    return { ...a, camera };
  }

  test("your whole body and head stand clear left of the crosshair, the frame's middle", () => {
    const { view } = aimed();
    for (const y of [me.y, me.y + HEAD_ABOVE_CENTER_M]) {
      const right = { ...me, x: me.x + BODY_HALF_WIDTH_M, y };
      assert.ok(across(view, right) < -0.08, `your right edge at ${y} m is ${across(view, right)} of the way left`);
    }
    // ... yet you're still well in the frame (the drawn bow in your left hand with you).
    const left = { ...me, x: me.x - BODY_HALF_WIDTH_M - 0.3 };
    assert.ok(across(view, left) > -0.85, `your left hand's side at ${across(view, left)}`);
  });

  test("the foe ahead stands at the crosshair, nothing in front of it", () => {
    const { view } = aimed();
    assert.ok(Math.abs(across(view, foe)) < 0.03, `the foe ${across(view, foe)} off the middle`);
  });

  test("it comes in a little and narrows the view, but never into your head", () => {
    const { view } = aimed();
    assert.ok(view.fovRad < CLOSE.fovRad, `fov ${view.fovRad / DEG}°`);
    const flat = Math.hypot(view.eye.x - me.x, view.eye.z - me.z);
    assert.ok(flat < Math.hypot(CLOSE.distanceM, CLOSE.sideM), `${flat} m off you, not nearer`);
    assert.ok(!insideSelf(view.eye, me), "in your head");
  });

  test("the crosshair keeps on the locked foe as it walks round you through the draw", () => {
    const a = arena({ ...me }, { ...foe }), camera = arenaCamera(a.ctx, CLOSE);
    for (let i = 0; i < 240; i++) camera(a.fight, FRAME_TIME);
    a.ctx.freeCamera = "aim";
    const foePos = a.fight.world.require(a.ctx.lock!, Body).pos;
    // Over 2.5 s it walks from straight ahead to close on your left (as the audit's Kobold did), then on round.
    for (let i = 0; i < 150; i++) {
      const t = (i + 1) / 150, a2 = -70 * DEG * t, d = 3 - 1.8 * t;
      Object.assign(foePos, { x: me.x + Math.sin(a2) * d, z: me.z + Math.cos(a2) * d });
      camera(a.fight, FRAME_TIME);
      if (i >= 18) assert.ok(Math.abs(across(a.view, foePos)) < 0.05, `frame ${i}: the foe ${across(a.view, foePos)} off`);
    }
  });

  test("a foe come nearer than the eye's side offset still turns the view with it, smoothly", () => {
    const a = arena({ ...me }, { ...foe }), camera = arenaCamera(a.ctx, CLOSE);
    for (let i = 0; i < 240; i++) camera(a.fight, FRAME_TIME);
    a.ctx.freeCamera = "aim";
    for (let i = 0; i < 30; i++) camera(a.fight, FRAME_TIME);
    const foePos = a.fight.world.require(a.ctx.lock!, Body).pos;
    let last = a.view.yaw;
    // In from 3 m to 0.6 m ahead-left, then round your left side at 0.6 m.
    for (let i = 0; i < 120; i++) {
      const t = (i + 1) / 120, d = i < 60 ? 3 - 2.4 * (t * 2) : 0.6, turn = -(i < 60 ? 30 * t * 2 : 30 + 60 * (t * 2 - 1)) * DEG;
      Object.assign(foePos, { x: me.x + Math.sin(turn) * d, z: me.z + Math.cos(turn) * d });
      camera(a.fight, FRAME_TIME);
      assert.ok(Math.abs(a.view.yaw - last) < 6 * DEG, `frame ${i}: turned ${(a.view.yaw - last) / DEG}°`);
      last = a.view.yaw;
    }
    const start = a.view.yaw;
    Object.assign(foePos, { x: me.x + Math.sin(-100 * DEG) * 0.6, z: me.z + Math.cos(-100 * DEG) * 0.6 });
    camera(a.fight, FRAME_TIME);
    assert.ok(a.view.yaw < start - 5 * DEG, `kept turning left with it: ${(a.view.yaw - start) / DEG}°`);
  });

  test("tracking the foe, your mouse still aims: a turn of your own stays turned", () => {
    const a = arena({ ...me }, { ...foe }), camera = arenaCamera(a.ctx, CLOSE);
    for (let i = 0; i < 240; i++) camera(a.fight, FRAME_TIME);
    a.ctx.freeCamera = "aim";
    for (let i = 0; i < 60; i++) camera(a.fight, FRAME_TIME);
    const before = a.view.yaw;
    a.view.yaw += 10 * DEG; // as a mouse turn would, between frames
    for (let i = 0; i < 60; i++) camera(a.fight, FRAME_TIME);
    assert.ok(Math.abs(a.view.yaw - before - 10 * DEG) < 1e-6, `turned ${(a.view.yaw - before) / DEG}°`);
  });

  test("it eases in and back out with no jump, and settles back where the lock had it", () => {
    const a = arena({ ...me }, foe), camera = arenaCamera(a.ctx, CLOSE);
    for (let i = 0; i < 240; i++) camera(a.fight, FRAME_TIME);
    const lockedEye = { ...a.view.eye };
    let biggest = 0, last = { ...a.view.eye };
    a.ctx.freeCamera = "aim";
    for (let i = 0; i < 60; i++) {
      camera(a.fight, FRAME_TIME);
      biggest = Math.max(biggest, eyeStep(a.view.eye, last));
      last = { ...a.view.eye };
    }
    a.ctx.freeCamera = null;
    for (let i = 0; i < 240; i++) {
      camera(a.fight, FRAME_TIME);
      biggest = Math.max(biggest, eyeStep(a.view.eye, last));
      last = { ...a.view.eye };
    }
    assert.ok(biggest < 0.12, `jumped ${biggest} m in a frame`);
    for (const axis of ["x", "y", "z"] as const) {
      assert.ok(Math.abs(a.view.eye[axis] - lockedEye[axis]) < 1e-3, `back, ${axis}`);
    }
  });

  test("it's quick: there within about a quarter second", () => {
    const a = arena({ ...me }, foe), camera = arenaCamera(a.ctx, CLOSE);
    for (let i = 0; i < 240; i++) camera(a.fight, FRAME_TIME);
    a.ctx.freeCamera = "aim";
    for (let i = 0; i < 18; i++) camera(a.fight, FRAME_TIME);
    const quarter = a.view.eye.x - me.x;
    for (let i = 0; i < 240; i++) camera(a.fight, FRAME_TIME);
    const settled = a.view.eye.x - me.x;
    assert.ok(Math.abs(settled - quarter) < 0.1 * Math.abs(settled), `${quarter} of ${settled} m out`);
  });

  test("first person, a pan, and the dev views keep their own framing while aiming", () => {
    const fpRun = arena({ ...me }, foe), fpCamera = arenaCamera(fpRun.ctx, FP);
    for (let i = 0; i < 240; i++) fpCamera(fpRun.fight, FRAME_TIME);
    const fpEye = { ...fpRun.view.eye };
    fpRun.ctx.freeCamera = "aim";
    for (let i = 0; i < 240; i++) fpCamera(fpRun.fight, FRAME_TIME);
    const fp = fpRun.view;
    assert.ok(eyeStep(fp.eye, fpEye) < 1e-6, "first person moved");
    assert.equal(fp.fovRad, FP.fovRad);
    for (const name of ["shoulder", "high", "both"] as const) {
      const tuning = cameraTuning(`?cam=${name}`);
      assert.equal(aimed(tuning).view.fovRad, tuning.fovRad, name);
    }
    const panned = arena({ ...me }, null), camera = arenaCamera(panned.ctx, CLOSE);
    panned.ctx.freeCamera = "pan";
    for (let i = 0; i < 240; i++) camera(panned.fight, FRAME_TIME);
    assert.equal(panned.view.fovRad, CLOSE.fovRad, "a pan isn't an aim");
  });
});

describe("a dodge in the close view", () => {
  /** Rolls along (dx, dz) as the fight does (fast, slowing to the end), drawing each frame; returns how far you got
   * from your place in the frame, and the biggest frame-to-frame step of the eye. */
  function roll(dx: number, dz: number, foe: Vec3 | null) {
    const me = { x: 0, y: CENTER_HEIGHT_M, z: -2.5 };
    const a = arena({ ...me }, foe), camera = arenaCamera(a.ctx, CLOSE);
    for (let i = 0; i < 240; i++) camera(a.fight, FRAME_TIME);
    const head = () => ({ ...a.body, y: a.body.y + HEAD_ABOVE_CENTER_M / 2 });
    const rest = across(a.view, head());
    const { duration, speed, endSpeed } = PLAYER.dodge;
    a.player.action = "dodge";
    let worst = 0, biggest = 0, last = { ...a.view.eye };
    for (let t = 0; t < duration + 0.5; t += FRAME_TIME) {
      if (t >= duration) a.player.action = "none";
      else {
        const progress = t / duration, v = speed + (endSpeed - speed) * progress * progress;
        a.body.x += dx * v * FRAME_TIME;
        a.body.z += dz * v * FRAME_TIME;
      }
      camera(a.fight, FRAME_TIME);
      worst = Math.max(worst, Math.abs(across(a.view, head()) - rest));
      biggest = Math.max(biggest, eyeStep(a.view.eye, last));
      last = { ...a.view.eye };
    }
    return { worst, biggest };
  }

  const ways = [[1, 0], [-1, 0], [0, -1], [0, 1], [-Math.SQRT1_2, -Math.SQRT1_2]] as const;

  test("you stay near your place in the frame: the camera keeps up, unlocked or locked", () => {
    for (const foe of [null, { x: 0, y: CENTER_HEIGHT_M, z: 1.5 }]) {
      for (const [dx, dz] of ways) {
        const { worst } = roll(dx, dz, foe);
        assert.ok(worst < 0.12, `rolling (${dx}, ${dz}), ${foe ? "locked" : "free"}: drifted ${worst} of the half-frame`);
      }
    }
  });

  test("it stays smooth: no frame jumps further than the roll itself", () => {
    const rollStepM = PLAYER.dodge.speed * FRAME_TIME;
    for (const foe of [null, { x: 0, y: CENTER_HEIGHT_M, z: 1.5 }]) {
      for (const [dx, dz] of ways) {
        const { biggest } = roll(dx, dz, foe);
        assert.ok(biggest < 1.6 * rollStepM, `rolling (${dx}, ${dz}): the eye jumped ${biggest} m in a frame`);
      }
    }
  });
});
