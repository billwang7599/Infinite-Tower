import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { Body, World, type Entity, type Vec3 } from "@infinite-tower/shared";
import type { Fight } from "@infinite-tower/shared/fight";
import { LocalPlayer } from "../../../src/modes/components.js";
import { Blend, type BattleContext } from "../../../src/modes/battle/context.js";
import { arenaCamera, CAMERA_SWING, CAMERA_VIEWS, insideSelf, type ArenaView } from "../../../src/modes/battle/camera.js";

// Aiming (a drawn bow, a chant) with your back to the arena's wall, the close view drops its lift over your head: the
// eye comes down into first person, so your arms, your bow and a close foe stay on screen. It eases down and back up
// on the aim's clock, with no snap; letting go returns to the lifted wall view.

const DEG = Math.PI / 180;
const FRAME_TIME = 1 / 60;
const CENTER_HEIGHT_M = 0.9;
const RADIUS_M = 6;
const CLOSE = CAMERA_VIEWS.close;
/** First person's eye sits this high over your middle; within FP_ARMS_FULL_M of it the arms are wholly drawn. */
const FP_EYE_M = CAMERA_VIEWS.fp.orbitHeightM;
const FP_ARMS_FULL_M = 0.5;
/** Close foes, from pressed in to sword's reach in front of you (unaimed, these sat 2–22° below the screen). */
const FOES_M = [0.9, 1.1, 1.3];

function arena(me: Vec3, foe: Vec3) {
  const world = new World();
  const add = (pos: Vec3): Entity => {
    const e = world.spawn();
    world.add(e, Body, { pos, vel: { x: 0, y: 0, z: 0 }, centerHeight: CENTER_HEIGHT_M, collider: 0 });
    return e;
  };
  world.add(add(me), LocalPlayer, true);
  const lock = add(foe);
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
  return { ctx, camera: arenaCamera(ctx as unknown as BattleContext, CLOSE), fight, view };
}

function inView(view: ArenaView, p: Vec3): boolean {
  const aspect = 16 / 9, halfUp = view.fovRad / 2, halfFlat = Math.atan(Math.tan(halfUp) * aspect);
  const f = { x: view.at.x - view.eye.x, y: view.at.y - view.eye.y, z: view.at.z - view.eye.z };
  const d = { x: p.x - view.eye.x, y: p.y - view.eye.y, z: p.z - view.eye.z };
  const turn = Math.atan2(d.x, d.z) - Math.atan2(f.x, f.z);
  const flatOff = Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn)));
  const upOff = Math.abs(Math.atan2(d.y, Math.hypot(d.x, d.z)) - Math.atan2(f.y, Math.hypot(f.x, f.z)));
  return flatOff < halfFlat && upOff < halfUp;
}

/** Pinned to the wall at angle `a` round the arena, facing the middle, a foe at sword's reach in front. */
function pinned(a: number, foeM = 1.1) {
  const out = RADIUS_M - 0.4, me = { x: Math.sin(a) * out, y: CENTER_HEIGHT_M, z: Math.cos(a) * out };
  const foe = { x: Math.sin(a) * (out - foeM), y: CENTER_HEIGHT_M, z: Math.cos(a) * (out - foeM) };
  const set = arena(me, foe);
  const face = () => Object.assign(set.view, { yaw: Math.atan2(-me.x, -me.z), pitch: CLOSE.lockPitchRad });
  // Settle locked on (the lifted wall view), then aim as a drawn bow does: the camera freed, facing the foe.
  for (let i = 0; i < 240; i++) set.camera(set.fight, FRAME_TIME);
  return { ...set, me, foe, face };
}

const fpEyeOff = (eye: Vec3, me: Vec3) => Math.hypot(eye.x - me.x, eye.y - (me.y + FP_EYE_M), eye.z - me.z);

describe("aiming with your back to the wall drops the lift over your head", () => {
  test("pinned and aiming: first person, the arms in view, a close foe's body on screen", () => {
    for (let n = 0; n < 8 * FOES_M.length; n++) {
      const k = n % 8, s = pinned((k / 8) * 2 * Math.PI, FOES_M[Math.floor(n / 8)]);
      // Locked, a foe this close has already brought the wall view down (camera.wallclose.test.ts): aiming keeps it there.
      assert.ok(insideSelf(s.view.eye, s.me), `${k}: locked, a close foe has the wall view in first person already`);
      s.ctx.freeCamera = "aim";
      for (let i = 0; i < 60; i++) {
        s.face();
        s.camera(s.fight, FRAME_TIME);
      }
      const what = `${k} (foe ${FOES_M[Math.floor(n / 8)]} m): eye ${JSON.stringify(s.view.eye)}`;
      assert.ok(insideSelf(s.view.eye, s.me), `${what}: not in first person`);
      assert.ok(fpEyeOff(s.view.eye, s.me) < FP_ARMS_FULL_M, `${what}: ${fpEyeOff(s.view.eye, s.me)} m off first person's eye, the arms not drawn`);
      // The foe's chest and head (its middle up to the top of its head) on screen.
      for (const y of [s.foe.y, s.foe.y + CENTER_HEIGHT_M * 0.8]) {
        assert.ok(inView(s.view, { ...s.foe, y }), `${what}: the foe at ${y.toFixed(2)} m is off screen`);
      }
    }
  });

  test("drawing and letting go eases down and back up with no snap, then lifts as before", () => {
    // Past sword's reach, so the locked view is lifted (a closer foe has already brought it down).
    const s = pinned(0.3, 2.5);
    const liftedY = s.view.eye.y;
    let most = 0, mostTurn = 0, lowest = Infinity;
    const look = () => {
      const f = { x: s.view.at.x - s.view.eye.x, y: s.view.at.y - s.view.eye.y, z: s.view.at.z - s.view.eye.z };
      const n = Math.hypot(f.x, f.y, f.z);
      return { x: f.x / n, y: f.y / n, z: f.z / n };
    };
    // Locked, the view frames the foe itself: no forced facing, so a turn here is the camera's own.
    const step = () => {
      const eye = { ...s.view.eye }, was = look();
      s.camera(s.fight, FRAME_TIME);
      const now = look();
      most = Math.max(most, Math.hypot(s.view.eye.x - eye.x, s.view.eye.y - eye.y, s.view.eye.z - eye.z));
      mostTurn = Math.max(mostTurn, Math.acos(Math.min(1, was.x * now.x + was.y * now.y + was.z * now.z)));
      lowest = Math.min(lowest, s.view.eye.y);
    };
    s.ctx.freeCamera = "aim";
    for (let i = 0; i < 60; i++) step();
    s.ctx.freeCamera = null;
    for (let i = 0; i < 120; i++) step();
    assert.ok(lowest < s.me.y + CENTER_HEIGHT_M, `it never came down: lowest ${lowest}`);
    // The lift is 1.2 m and the aim eases over a quarter second, smoothstepped: about 0.12 m a frame at the fastest.
    assert.ok(most < 0.15, `the eye jumped ${most.toFixed(3)} m in a frame`);
    // The look turns no faster than the camera's turn cap, drawing or letting go.
    assert.ok(mostTurn <= CAMERA_SWING.maxTurnRadPerSec * FRAME_TIME + 1e-6, `the look turned ${(mostTurn / DEG).toFixed(2)}° in a frame`);
    assert.ok(Math.abs(s.view.eye.y - liftedY) < 0.05, `let go, back up to the lift: ${s.view.eye.y} vs ${liftedY}`);
  });

  test("in the open, aiming doesn't change: nothing to drop", () => {
    const me = { x: 0, y: CENTER_HEIGHT_M, z: 0 }, s = arena(me, { x: 0, y: CENTER_HEIGHT_M, z: 4 });
    s.ctx.freeCamera = "aim";
    for (let i = 0; i < 120; i++) s.camera(s.fight, FRAME_TIME);
    assert.ok(!insideSelf(s.view.eye, me), "out over your shoulder, as ever");
  });
});
