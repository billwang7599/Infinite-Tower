import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { Body, Player, World, type Entity, type Vec3 } from "@infinite-tower/shared";
import type { Fight } from "@infinite-tower/shared/fight";
import { LocalPlayer } from "../../../src/modes/components.js";
import { Blend, type BattleContext } from "../../../src/modes/battle/context.js";
import {
  arenaCamera, CAMERA_VIEWS, CAMERA_SWING, pressedShare, insideSelf, type ArenaView, type CameraTuning,
} from "../../../src/modes/battle/camera.js";
import { playerDoing } from "../../fixtures/players.js";

// Big turns (a lock that moves, a dodge through the foe) and the arena's wall: the camera eases, never whips.

const DEG = Math.PI / 180;
const FRAME_TIME = 1 / 60;
const CENTER_HEIGHT_M = 0.9;
const { close: CLOSE, fp: FP } = CAMERA_VIEWS;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

function arena(me: Vec3, foes: Vec3[], radiusM = 20) {
  const world = new World();
  const add = (pos: Vec3): Entity => {
    const e = world.spawn();
    world.add(e, Body, { pos, vel: { x: 0, y: 0, z: 0 }, centerHeight: CENTER_HEIGHT_M, collider: 0 });
    return e;
  };
  const self = add(me);
  world.add(self, LocalPlayer, true);
  const foeIds = foes.map(add);
  const view: ArenaView = {
    yaw: 0, pitch: CLOSE.lockPitchRad, fovRad: CLOSE.fovRad, eye: { x: 0, y: 0, z: 0 }, at: { x: 0, y: 0, z: 0 },
  };
  const ctx = {
    view, lock: foeIds[0] ?? null, freeCamera: null, blend: new Blend(),
    actions: { lookDelta: () => ({ dx: 0, dy: 0 }) },
    polled: {
      held: new Set(), pressed: [], flicks: [], move: { x: 0, z: 0 }, turn: 0, look: 0, dragging: false, zoom: 0,
    },
    settings: { camera: { get: () => ({ sensitivity: 1 }) } },
  } as unknown as BattleContext;
  const fight = { world, arena: { radius: radiusM } } as unknown as Fight;
  const body = world.require(self, Body).pos;
  return { ctx, fight, view, body, foeIds, self };
}

/** One frame: how far the view turned (yaw), and how far the eye moved apart from the body's own move. */
function stepper(camera: (f: Fight, dt: number) => void, fight: Fight, view: ArenaView, body: Vec3) {
  return (move?: () => void) => {
    const yaw = view.yaw, rel = { x: view.eye.x - body.x, y: view.eye.y - body.y, z: view.eye.z - body.z };
    move?.();
    camera(fight, FRAME_TIME);
    const swing = Math.hypot(view.eye.x - body.x - rel.x, view.eye.y - body.y - rel.y, view.eye.z - body.z - rel.z);
    return { turned: Math.abs(wrap(view.yaw - yaw)), swing };
  };
}

/** Where a camera long settled with you and the foe standing here faces (the close view turns off a near foe). */
function settledYaw(tuning: CameraTuning, me: Vec3, foe: Vec3): number {
  const { ctx, fight, view } = arena({ ...me }, [{ ...foe }]);
  const camera = arenaCamera(ctx, tuning);
  for (let i = 0; i < 480; i++) camera(fight, FRAME_TIME);
  return view.yaw;
}

const turnCap = CAMERA_SWING.maxTurnRadPerSec * FRAME_TIME;
const swingCap = CAMERA_SWING.maxEyeSwingMPerSec * FRAME_TIME;

describe("a big change of where the lock points eases round at a capped rate", () => {
  test("the caps still leave room to keep up with a foe circled at a full run, a metre away", () => {
    const circledRadPerSec = 6 / 1;
    assert.ok(CAMERA_SWING.maxTurnRadPerSec > circledRadPerSec * 1.1, "the turn cap");
    const orbit = Math.hypot(CLOSE.distanceM, CLOSE.sideM + CLOSE.nearSideM);
    assert.ok(CAMERA_SWING.maxEyeSwingMPerSec > circledRadPerSec * orbit * 1.1, "the eye's swing cap");
    assert.ok(CAMERA_SWING.maxTurnRadPerSec < 540 * DEG, "the turn cap is a real cap");
  });

  for (const [name, tuning] of [["close", CLOSE], ["first person", FP]] as const) {
    test(`${name}: a forward dodge through the locked foe turns the view round, never whipping`, () => {
      const { ctx, fight, view, body } = arena({ x: 0, y: CENTER_HEIGHT_M, z: -1.5 }, [{ x: 0, y: CENTER_HEIGHT_M, z: 0 }]);
      const camera = arenaCamera(ctx, tuning), step = stepper(camera, fight, view, body);
      for (let i = 0; i < 240; i++) camera(fight, FRAME_TIME);
      let most = { turned: 0, swing: 0 };
      // A dodge at 12 m/s straight through it, to 1.5 m past it.
      for (let i = 0; i < 15; i++) {
        const s = step(() => { body.z += 0.2; });
        most = { turned: Math.max(most.turned, s.turned), swing: Math.max(most.swing, s.swing) };
      }
      for (let i = 0; i < 60; i++) {
        const s = step();
        most = { turned: Math.max(most.turned, s.turned), swing: Math.max(most.swing, s.swing) };
      }
      assert.ok(most.turned <= turnCap + 1e-9, `turned ${most.turned / DEG}° in a frame`);
      assert.ok(most.swing <= swingCap + 0.02, `the eye swung ${most.swing} m in a frame`);
      const goal = settledYaw(tuning, body, fight.world.require(ctx.lock!, Body).pos);
      assert.ok(Math.abs(wrap(goal - Math.PI)) < 31 * DEG, `faces back toward the foe: ${goal / DEG}°`);
      assert.ok(Math.abs(wrap(view.yaw - goal)) < 1 * DEG, `came round: ${view.yaw / DEG}° against ${goal / DEG}°`);
    });
  }

  test("the lock moves to a foe behind you (the last one died): it turns round at the cap and gets there", () => {
    const me = { x: 0, y: CENTER_HEIGHT_M, z: 0 };
    const behind = { x: Math.sin(160 * DEG) * 2.5, y: CENTER_HEIGHT_M, z: Math.cos(160 * DEG) * 2.5 };
    const { ctx, fight, view, body, foeIds } = arena(me, [{ x: 0, y: CENTER_HEIGHT_M, z: 2.5 }, behind]);
    const camera = arenaCamera(ctx, CLOSE), step = stepper(camera, fight, view, body);
    for (let i = 0; i < 240; i++) camera(fight, FRAME_TIME);
    ctx.lock = foeIds[1]!;
    let most = { turned: 0, swing: 0 }, frames = 0;
    // At this reach the close turn (pressedShare) takes a little of nearTurnRad: it comes round to there.
    const there = 160 * DEG - CLOSE.nearTurnRad * pressedShare(2.5);
    while (Math.abs(wrap(view.yaw - there)) > 1 * DEG && frames < 120) {
      const s = step();
      most = { turned: Math.max(most.turned, s.turned), swing: Math.max(most.swing, s.swing) };
      frames++;
    }
    assert.ok(most.turned <= turnCap + 1e-9, `turned ${most.turned / DEG}° in a frame`);
    assert.ok(most.swing <= swingCap + 0.02, `the eye swung ${most.swing} m in a frame`);
    assert.ok(frames < 60, `took ${frames} frames to come round`);
  });

  test("a big turn carries the look point round with it: the look never swings faster than the view", () => {
    const me = { x: 0, y: CENTER_HEIGHT_M, z: 0 };
    const { ctx, fight, view, foeIds } = arena(me, [{ x: 0, y: CENTER_HEIGHT_M, z: 3 }, { x: 0, y: CENTER_HEIGHT_M, z: -3 }]);
    const camera = arenaCamera(ctx, CLOSE);
    for (let i = 0; i < 240; i++) camera(fight, FRAME_TIME);
    ctx.lock = foeIds[1]!;
    const lookYaw = () => Math.atan2(view.at.x - view.eye.x, view.at.z - view.eye.z);
    for (let i = 0; i < 90; i++) {
      const before = lookYaw();
      camera(fight, FRAME_TIME);
      const turned = Math.abs(wrap(lookYaw() - before));
      assert.ok(turned <= turnCap * 1.5, `frame ${i}: the look turned ${turned / DEG}°`);
    }
  });

  test("circling a foe a metre off at a full run, it keeps up: the view turns as fast as the foe goes round", () => {
    for (const tuning of [CLOSE, FP] as CameraTuning[]) {
      const foe = { x: 0, y: CENTER_HEIGHT_M, z: 0 }, radiusM = 1, speed = 6 / radiusM;
      const { ctx, fight, view, body } = arena({ x: 0, y: CENTER_HEIGHT_M, z: -radiusM }, [foe]);
      const camera = arenaCamera(ctx, tuning);
      for (let i = 0; i < 240; i++) camera(fight, FRAME_TIME);
      let a = 0, last = view.yaw;
      for (let i = 0; i < 120; i++) {
        a += speed * FRAME_TIME;
        Object.assign(body, { x: -Math.sin(a) * radiusM, z: -Math.cos(a) * radiusM });
        last = view.yaw;
        camera(fight, FRAME_TIME);
      }
      const rate = Math.abs(wrap(view.yaw - last)) / FRAME_TIME;
      assert.ok(Math.abs(rate - speed) < 0.02 * speed, `${tuning.distanceM} m: ${rate} rad/s against ${speed}`);
    }
  });
});

describe("near the arena's wall the camera pulls in quickly but lets out slowly", () => {
  const RADIUS_M = 16, eyeOff = (view: ArenaView, body: Vec3) => Math.hypot(view.eye.x - body.x, view.eye.z - body.z);

  test("strafing off the wall with the foe along it, the eye eases back out, never pumping in and out", () => {
    const me = { x: 0, y: CENTER_HEIGHT_M, z: -(RADIUS_M - 0.36) };
    // The foe along the wall: the view looks along it, where the room behind changes fastest as you step in.
    const { ctx, fight, view, body } = arena(me, [{ x: 2.5, y: CENTER_HEIGHT_M, z: me.z + 0.3 }], RADIUS_M);
    const camera = arenaCamera(ctx, CLOSE);
    for (let i = 0; i < 240; i++) camera(fight, FRAME_TIME);
    let mostOut = 0, mostIn = 0;
    // Off the wall at a walk (S+A), then back to it, twice: 0.1 m a frame.
    for (const dz of [0.1, -0.1, 0.1, -0.1]) {
      for (let i = 0; i < 12; i++) {
        const before = eyeOff(view, body);
        body.z = Math.max(-(RADIUS_M - 0.36), body.z + dz * 0.8);
        body.x -= dz * 0.6 * Math.sign(dz);
        camera(fight, FRAME_TIME);
        const change = eyeOff(view, body) - before;
        mostOut = Math.max(mostOut, change);
        mostIn = Math.max(mostIn, -change);
        const inside = Math.max(RADIUS_M - 0.39, Math.hypot(body.x, body.z)) + 1e-9;
        assert.ok(Math.hypot(view.eye.x, view.eye.z) <= inside, `out among the stones: ${JSON.stringify(view.eye)}`);
      }
    }
    assert.ok(mostOut <= CAMERA_SWING.wallLetOutMPerSec * FRAME_TIME + 0.05, `let out ${mostOut} m in a frame`);
    assert.ok(mostIn < 0.5, `pulled in ${mostIn} m in a frame`);
  });

  test("off the wall it still comes all the way back out, and the lift with it", () => {
    const me = { x: 0, y: CENTER_HEIGHT_M, z: -(RADIUS_M - 0.36) };
    const { ctx, fight, view, body } = arena(me, [{ x: 0, y: CENTER_HEIGHT_M, z: me.z + 2.5 }], RADIUS_M);
    const camera = arenaCamera(ctx, CLOSE);
    for (let i = 0; i < 240; i++) camera(fight, FRAME_TIME);
    const pinnedOff = Math.hypot(view.eye.x - body.x, view.eye.z - body.z);
    body.z += 4;
    const foe = fight.world.require(ctx.lock!, Body).pos;
    foe.z += 4;
    for (let i = 0; i < 240; i++) camera(fight, FRAME_TIME);
    const open = arena({ ...body }, [{ ...foe }], 40), openCamera = arenaCamera(open.ctx, CLOSE);
    for (let i = 0; i < 240; i++) openCamera(open.fight, FRAME_TIME);
    for (const axis of ["x", "y", "z"] as const) {
      assert.ok(Math.abs(view.eye[axis] - open.view.eye[axis]) < 1e-3, `eye ${axis}: ${view.eye[axis]} vs ${open.view.eye[axis]}`);
    }
    // Pinned, the eye had stepped out beside you along the wall (wallEdge.ts), not behind you.
    assert.ok(pinnedOff > 0.9, `it had stepped out beside you: ${pinnedOff} m`);
  });
});

describe("first person: a dodge with your back to the wall", () => {
  test("with no room to zoom out behind you, it stays first person (your arms in view), not halfway", () => {
    const RADIUS_M = 10, me = { x: 0, y: CENTER_HEIGHT_M, z: -(RADIUS_M - 0.36) };
    const { ctx, fight, view, body, self } = arena(me, [{ x: 0, y: CENTER_HEIGHT_M, z: me.z + 2.5 }], RADIUS_M);
    const player = playerDoing("none", 0);
    fight.world.add(self, Player, player);
    const camera = arenaCamera(ctx, FP);
    for (let i = 0; i < 240; i++) camera(fight, FRAME_TIME);
    player.action = "dodge";
    for (let i = 0; i < 24; i++) {
      body.x += 0.15;
      camera(fight, FRAME_TIME);
      const fromEyes = Math.hypot(view.eye.x - body.x, view.eye.y - body.y - FP.orbitHeightM, view.eye.z - body.z);
      assert.ok(fromEyes < 0.5, `frame ${i}: the eye ${fromEyes} m off your eyes, neither first person nor behind`);
      assert.ok(insideSelf(view.eye, body), `frame ${i}`);
    }
  });

  test("with room behind, the dodge still zooms out to see where you went", () => {
    const me = { x: 0, y: CENTER_HEIGHT_M, z: 0 };
    const { ctx, fight, view, body, self } = arena(me, [{ x: 0, y: CENTER_HEIGHT_M, z: 2.5 }], 40);
    const player = playerDoing("none", 0);
    fight.world.add(self, Player, player);
    const camera = arenaCamera(ctx, FP);
    for (let i = 0; i < 240; i++) camera(fight, FRAME_TIME);
    player.action = "dodge";
    for (let i = 0; i < 30; i++) camera(fight, FRAME_TIME);
    assert.ok(!insideSelf(view.eye, body), "zoomed out");
  });

  // The close view's eye at its farthest: its distance behind, out over your shoulder by its side and near-foe slide.
  const closeReachM = Math.hypot(CLOSE.distanceM, CLOSE.sideM + CLOSE.nearSideM);
  const flatOff = (view: ArenaView, body: Vec3) => Math.hypot(view.eye.x - body.x, view.eye.z - body.z);

  for (const [name, foes] of [["free", []], ["locked", [{ x: 0, y: CENTER_HEIGHT_M, z: 2.5 }]]] as const) {
    test(`${name}, in the open: out to the close view's framing at most, gently and capped, then back into first person`, () => {
      const me = { x: 0, y: CENTER_HEIGHT_M, z: 0 };
      const { ctx, fight, view, body, self } = arena(me, [...foes], 40);
      const player = playerDoing("none", 0);
      fight.world.add(self, Player, player);
      const camera = arenaCamera(ctx, FP), step = stepper(camera, fight, view, body);
      for (let i = 0; i < 240; i++) camera(fight, FRAME_TIME);
      const fpOff = flatOff(view, body);
      player.action = "dodge";
      // A whole dodge (0.42 s) and then some, rolling sideways at 12 m/s.
      const first = step(() => { body.x += 0.2; });
      assert.ok(first.swing <= 0.12, `the eye moved ${first.swing} m in the first frame`);
      let farthest = flatOff(view, body);
      for (let i = 0; i < 40; i++) {
        const s = step(() => { body.x += 0.2; });
        assert.ok(s.swing <= swingCap + 1e-9, `frame ${i}: the eye swung ${s.swing} m`);
        farthest = Math.max(farthest, flatOff(view, body));
      }
      assert.ok(farthest <= closeReachM + 0.05, `the eye went ${farthest} m out, past the close view's ${closeReachM} m`);
      assert.ok(farthest >= CLOSE.distanceM * 0.9, `the eye only went ${farthest} m out`);
      player.action = "none";
      for (let i = 0; i < 120; i++) {
        const s = step();
        assert.ok(s.swing <= swingCap + 1e-9, `back, frame ${i}: the eye swung ${s.swing} m`);
      }
      assert.ok(Math.abs(flatOff(view, body) - fpOff) < 1e-3, `back ${flatOff(view, body)} m off, not first person's ${fpOff}`);
      assert.ok(insideSelf(view.eye, body), "back in first person");
    });
  }
});

describe("a big turn starts gently", () => {
  test("letting go of an aim turned well off the lock, the view sets off slowly, then speeds up to the cap", () => {
    const me = { x: 0, y: CENTER_HEIGHT_M, z: 0 };
    const { ctx, fight, view, body } = arena(me, [{ x: 0, y: CENTER_HEIGHT_M, z: 1.5 }]);
    const camera = arenaCamera(ctx, CLOSE), step = stepper(camera, fight, view, body);
    for (let i = 0; i < 240; i++) camera(fight, FRAME_TIME);
    ctx.freeCamera = "aim";
    // Aimed (and turned by hand) 40° off the foe.
    for (let i = 0; i < 30; i++) { view.yaw = 40 * DEG; camera(fight, FRAME_TIME); }
    ctx.freeCamera = null;
    const first = step();
    assert.ok(first.turned <= 1.5 * DEG, `the first frame turned ${first.turned / DEG}°`);
    assert.ok(first.swing <= 0.12, `the eye moved ${first.swing} m in the first frame`);
    let last = first.turned;
    for (let i = 0; i < 6; i++) {
      const s = step();
      assert.ok(s.turned <= last + CAMERA_SWING.maxTurnAccelRadPerSec2 * FRAME_TIME ** 2 + 1e-9, `frame ${i}: sped up too fast`);
      last = s.turned;
    }
    for (let i = 0; i < 60; i++) step();
    const goal = settledYaw(CLOSE, body, fight.world.require(ctx.lock!, Body).pos);
    assert.ok(Math.abs(wrap(view.yaw - goal)) < 1 * DEG, `came back to the lock: ${view.yaw / DEG}° against ${goal / DEG}°`);
  });
});

describe("the close-foe turn and a close aim's release are under the same caps", () => {
  const accelStep = CAMERA_SWING.maxTurnAccelRadPerSec2 * FRAME_TIME ** 2;

  test("the locked foe steps from 2 m to 0.8 m in a frame: the close view's turn eases in, never jumps", () => {
    const { ctx, fight, view, body } = arena({ x: 0, y: CENTER_HEIGHT_M, z: -2 }, [{ x: 0, y: CENTER_HEIGHT_M, z: 0 }]);
    const camera = arenaCamera(ctx, CLOSE), step = stepper(camera, fight, view, body);
    for (let i = 0; i < 240; i++) camera(fight, FRAME_TIME);
    const before = view.yaw;
    const foe = fight.world.require(ctx.lock!, Body).pos;
    const first = step(() => { foe.z = body.z + 0.8; });
    assert.ok(first.turned <= accelStep + 1e-9, `the first frame turned ${first.turned / DEG}°`);
    assert.ok(first.swing <= 0.12, `the eye moved ${first.swing} m in the first frame`);
    let last = first.turned, most = first;
    for (let i = 0; i < 90; i++) {
      const s = step();
      assert.ok(s.turned <= turnCap + 1e-9, `frame ${i}: turned ${s.turned / DEG}°`);
      assert.ok(s.turned <= last + accelStep + 1e-9, `frame ${i}: sped up too fast`);
      most = { turned: Math.max(most.turned, s.turned), swing: Math.max(most.swing, s.swing) };
      last = s.turned;
    }
    assert.ok(most.swing <= swingCap + 0.02, `the eye swung ${most.swing} m in a frame`);
    const turnedOff = Math.abs(wrap(view.yaw - before));
    const more = CLOSE.nearTurnRad * (pressedShare(0.8) - pressedShare(2));
    assert.ok(Math.abs(turnedOff - more) < 1 * DEG, `settled ${turnedOff / DEG}° further off the foe, not ${more / DEG}°`);
  });

  test("letting go of an aim at a foe 0.8 m off (the view about 37° off it): capped, gentle, and back on the lock", () => {
    const { ctx, fight, view, body } = arena({ x: 0, y: CENTER_HEIGHT_M, z: -0.8 }, [{ x: 0, y: CENTER_HEIGHT_M, z: 0 }]);
    const camera = arenaCamera(ctx, CLOSE), step = stepper(camera, fight, view, body);
    for (let i = 0; i < 240; i++) camera(fight, FRAME_TIME);
    ctx.freeCamera = "aim";
    for (let i = 0; i < 240; i++) camera(fight, FRAME_TIME);
    const aimedOff = Math.abs(wrap(view.yaw));
    assert.ok(aimedOff > 30 * DEG, `aimed only ${aimedOff / DEG}° off the foe`);
    ctx.freeCamera = null;
    const first = step();
    assert.ok(first.turned <= accelStep + 1e-9, `the first frame turned ${first.turned / DEG}°`);
    assert.ok(first.swing <= 0.12, `the eye moved ${first.swing} m in the first frame`);
    let last = first.turned;
    for (let i = 0; i < 120; i++) {
      const s = step();
      assert.ok(s.turned <= turnCap + 1e-9, `frame ${i}: turned ${s.turned / DEG}°`);
      assert.ok(s.turned <= last + accelStep + 1e-9, `frame ${i}: sped up too fast`);
      assert.ok(s.swing <= swingCap + 0.02, `frame ${i}: the eye swung ${s.swing} m`);
      last = s.turned;
    }
    assert.ok(Math.abs(wrap(view.yaw + CLOSE.nearTurnRad)) < 1 * DEG, `came back to the close view: ${view.yaw / DEG}°`);
  });
});
