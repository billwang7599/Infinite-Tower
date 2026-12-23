import assert from "node:assert/strict";
import { before, describe, test } from "node:test";
import {
  BASE_STATS, Body, copyInput, emptyBag, emptyEquipment, IDLE_INPUT, maxHpOf, newCore, packFor, Player, PLAYER,
  staminaMaxOf, World, type EnemyDef, type Entity, type Vec3,
} from "@infinite-tower/shared";
import { Fight, initPhysics } from "@infinite-tower/shared/fight";
import { LocalPlayer } from "../../../src/modes/components.js";
import { CROSSHAIR_MIN_M, playerAim } from "../../../src/modes/battle/aim.js";
import { Blend, type BattleContext } from "../../../src/modes/battle/context.js";
import {
  arenaCamera, blocksView, CAMERA_PRESETS, CAMERA_VIEWS, cameraTuning, FLOOR_MARGIN_M, insideSelf,
  type ArenaView, type CameraTuning,
} from "../../../src/modes/battle/camera.js";
import { orbitBack, PITCH, TURN } from "../../../src/modes/orbit.js";
import { playerDoing } from "../../fixtures/players.js";

const DEG = Math.PI / 180;
const FRAME_TIME = 1 / 60;
const CENTER_HEIGHT_M = 0.9;
const SHOULDER = CAMERA_VIEWS.shoulder;
const FP = CAMERA_VIEWS.fp;
const CLOSE = CAMERA_VIEWS.close;

function arena(me: Vec3, foe: Vec3 | null, radiusM = 20) {
  const world = new World();
  const add = (pos: Vec3): Entity => {
    const e = world.spawn();
    world.add(e, Body, { pos, vel: { x: 0, y: 0, z: 0 }, centerHeight: CENTER_HEIGHT_M, collider: 0 });
    return e;
  };
  world.add(add(me), LocalPlayer, true);
  const lock = foe ? add(foe) : null;
  const view: ArenaView = {
    yaw: 0, pitch: SHOULDER.lockPitchRad, fovRad: SHOULDER.fovRad, eye: { x: 0, y: 0, z: 0 }, at: { x: 0, y: 0, z: 0 },
  };
  const drag = { dx: 0, dy: 0 };
  const ctx = {
    view, lock, freeCamera: null, blend: new Blend(),
    actions: { lookDelta: () => ({ ...drag }) },
    polled: {
      held: new Set(), pressed: [], flicks: [], move: { x: 0, z: 0 }, turn: 0, look: 0, dragging: false, zoom: 0,
    },
    settings: { camera: { get: () => ({ sensitivity: 1 }) } },
  } as unknown as BattleContext;
  const fight = { world, arena: { radius: radiusM } } as unknown as Fight;
  return { ctx, fight, view, drag };
}

function settle(tuning: CameraTuning, me: Vec3, foe: Vec3 | null, radiusM?: number): ArenaView {
  const { ctx, fight, view } = arena(me, foe, radiusM);
  const camera = arenaCamera(ctx, tuning);
  for (let i = 0; i < 240; i++) camera(fight, FRAME_TIME);
  return view;
}

function dodger(fight: Fight): (dodging: boolean) => void {
  const player = playerDoing("none", 0);
  fight.world.add(fight.world.first(LocalPlayer)![0], Player, player);
  return (dodging) => {
    player.action = dodging ? "dodge" : "none";
  };
}

const distanceOf = (view: ArenaView, me: Vec3) => Math.hypot(view.eye.x - me.x, view.eye.z - me.z);

const near = (actual: number, expected: number, what: string, within = 1e-6) =>
  assert.ok(Math.abs(actual - expected) < within, `${what}: ${actual} isn't ${expected}`);

describe("the camera's dev flags", () => {
  test("no flag: the close view over the shoulder, the fight's; first person only by its flag", () => {
    assert.deepEqual(cameraTuning(""), CLOSE);
    assert.deepEqual(cameraTuning("?pixel=3&outline"), CLOSE);
    assert.ok(CLOSE.distanceM > 1 && CLOSE.distanceM < SHOULDER.distanceM, "behind you, nearer than the shoulder's");
    assert.deepEqual(cameraTuning("?cam=fp"), FP);
  });

  test("each flag sets one number of the fight's view; pitch and fov are in degrees", () => {
    const shoulder = (flag: string) => cameraTuning(`?cam=shoulder&${flag}`);
    assert.equal(shoulder("cam.dist=5").distanceM, 5);
    assert.equal(shoulder("cam.height=2").orbitHeightM, 2);
    assert.equal(shoulder("cam.side=0.8").sideM, 0.8);
    assert.equal(shoulder("cam.nearside=-0.3").nearSideM, -0.3);
    assert.equal(shoulder("cam.look=0.5").lockLookShare, 0.5);
    near(shoulder("cam.pitch=30").lockPitchRad, 30 * DEG, "pitch");
    near(shoulder("cam.fov=60").fovRad, 60 * DEG, "fov");
    assert.equal(shoulder("cam.fade").fade, true);
    assert.equal(shoulder("cam.dist=5").sideM, SHOULDER.sideM);
    near(cameraTuning("?cam.fov=90").fovRad, 90 * DEG, "the close view's fov");
    assert.equal(cameraTuning("?cam.fov=90").distanceM, CLOSE.distanceM);
  });

  test("a preset is the fight's view in place of the close one, over the shoulder's; a flag after it wins", () => {
    for (const [name, preset] of Object.entries(CAMERA_PRESETS)) {
      assert.deepEqual(cameraTuning(`?cam=${name}`), { ...SHOULDER, ...preset }, name);
    }
    assert.deepEqual(cameraTuning("?cam=shoulder"), SHOULDER);
    assert.deepEqual(cameraTuning("?cam=fp"), FP);
    const close = cameraTuning("?cam=close&cam.dist=6");
    assert.equal(close.distanceM, 6);
    assert.equal(close.lockPitchRad, CLOSE.lockPitchRad);
  });

  test("cam.walllift sets the close view's lift over your head at the wall, in metres", () => {
    assert.equal(cameraTuning("?cam.walllift=2").wallLiftM, 2);
    assert.ok(cameraTuning("").wallLiftM > 0);
  });

  test("an unknown preset or a number that isn't one leaves the default", () => {
    for (const search of ["?cam=nope", "?cam=constructor", "?cam.dist=far&cam.side="]) {
      assert.deepEqual(cameraTuning(search), cameraTuning(""), search);
    }
  });
});

describe("the player's battle view setting", () => {
  test("over the shoulder is the close view, first person the first person's", () => {
    assert.deepEqual(cameraTuning("", "shoulder"), CLOSE);
    assert.deepEqual(cameraTuning("", "firstPerson"), FP);
    assert.deepEqual(cameraTuning("?pixel=3", "firstPerson"), FP);
  });

  test("a dev ?cam= preset overrides the setting; a number flag still applies over the setting's view", () => {
    assert.deepEqual(cameraTuning("?cam=fp", "shoulder"), FP);
    assert.deepEqual(cameraTuning("?cam=close", "firstPerson"), CLOSE);
    assert.deepEqual(cameraTuning("?cam=nonsense", "firstPerson"), FP);
    near(cameraTuning("?cam.fov=90", "firstPerson").fovRad, 90 * DEG, "fov over first person");
    assert.equal(cameraTuning("?cam.fov=90", "firstPerson").distanceM, FP.distanceM);
  });

  test("switched mid-fight, the camera eases from one view to the other, with no jump", () => {
    const me = { x: 0, y: CENTER_HEIGHT_M, z: -4 };
    const { ctx, fight, view } = arena(me, { x: 0, y: CENTER_HEIGHT_M, z: 0 });
    let tuning: CameraTuning = CLOSE;
    const camera = arenaCamera(ctx, () => tuning);
    for (let i = 0; i < 240; i++) camera(fight, FRAME_TIME);
    assert.ok(!insideSelf(view.eye, me), "starts behind you");
    tuning = FP;
    let last = { ...view.eye };
    for (let i = 0; i < 240; i++) {
      camera(fight, FRAME_TIME);
      assert.ok(Math.hypot(view.eye.x - last.x, view.eye.y - last.y, view.eye.z - last.z) < 0.3, `jump at ${i}`);
      last = { ...view.eye };
    }
    assert.ok(insideSelf(view.eye, me), "ends in first person");
    near(view.fovRad, FP.fovRad, "first person's fov");
  });
});

describe("the views apply locked or not", () => {
  test("unlocked, the camera keeps the view's distance and side offset; only its direction is free", () => {
    for (const name of ["shoulder", "close"] as const) {
      const { ctx, fight, view } = arena({ x: 0, y: 0, z: 0 }, null), tuning = cameraTuning(`?cam=${name}`);
      const camera = arenaCamera(ctx, tuning);
      for (let i = 0; i < 240; i++) camera(fight, FRAME_TIME);
      const { distanceM, sideM, orbitHeightM, lookHeightM, lookAheadM, lookSideShare } = tuning, pitch = view.pitch;
      near(view.eye.x, sideM, `${name} eye x`);
      near(view.eye.z, -Math.cos(pitch) * distanceM, `${name} eye z`);
      near(view.eye.y, orbitHeightM + Math.sin(pitch) * distanceM, `${name} eye y`);
      near(view.at.x, sideM * lookSideShare, `${name} at x`);
      near(view.at.y, lookHeightM - Math.sin(pitch) * lookAheadM, `${name} at y`);
      near(view.at.z, Math.cos(pitch) * lookAheadM, `${name} at z`);
    }
  });

  test("locked, the shoulder view comes in over the shoulder and looks toward the target", () => {
    const me = { x: 0, y: 0, z: 0 }, view = settle(SHOULDER, me, { x: 0, y: 0, z: 10 });
    const { distanceM, sideM, lockPitchRad, lockLookMaxM, orbitHeightM, lookHeightM } = SHOULDER;
    near(view.pitch, lockPitchRad, "pitch");
    near(view.eye.x, sideM, "eye x");
    near(view.eye.z, -Math.cos(lockPitchRad) * distanceM, "eye z");
    near(view.eye.y, orbitHeightM + Math.sin(lockPitchRad) * distanceM, "eye y");
    near(view.at.z, lockLookMaxM, "at z");
    // As far down as from the eye to the look height over you, unshifted: shifted ahead, the look keeps that tilt.
    const eyeZ = view.eye.z, tilt = (view.eye.y - lookHeightM) / -eyeZ;
    near(view.at.y, view.eye.y - tilt * (lockLookMaxM - eyeZ), "at y");
  });

  test("locking and unlocking ease, with no jump; unlocking keeps the view", () => {
    const me = { x: 0, y: 0.7, z: 0 }, { ctx, fight, view } = arena(me, { x: 0, y: 0.7, z: 10 });
    const camera = arenaCamera(ctx, FP), lock = ctx.lock;
    const run = (frames: number) => {
      let biggestStepM = 0;
      for (let i = 0; i < frames; i++) {
        const before = { ...view.eye };
        camera(fight, FRAME_TIME);
        biggestStepM = Math.max(biggestStepM, Math.hypot(view.eye.x - before.x, view.eye.z - before.z));
      }
      return biggestStepM;
    };
    run(240);
    assert.equal(insideSelf(view.eye, me), true, "locked in first person");
    ctx.lock = null;
    assert.ok(run(240) < 0.5, "unlocking jumped");
    near(view.fovRad, FP.fovRad, "fp fov");
    assert.equal(insideSelf(view.eye, me), true, "unlocked in first person");
    ctx.lock = lock;
    assert.ok(run(240) < 0.5, "locking jumped");
    assert.equal(insideSelf(view.eye, me), true, "locked in first person");
  });

  test("freed (a pan or a drawn bow), it turns by hand off the target; held again, it eases back, with no jump", () => {
    for (const free of ["pan", "aim"] as const) {
      const me = { x: 0, y: 0.7, z: 0 }, { ctx, fight, view, drag } = arena(me, { x: 0, y: 0.7, z: 10 });
      const camera = arenaCamera(ctx, SHOULDER);
      for (let i = 0; i < 240; i++) camera(fight, FRAME_TIME);
      const locked = view.yaw;
      ctx.freeCamera = free;
      drag.dx = 200;
      camera(fight, FRAME_TIME);
      near(view.yaw - locked, 200 * TURN.mouseRadPerPx, `${free}: turned by the drag`, 1e-9);
      drag.dx = 0;
      for (let i = 0; i < 60; i++) camera(fight, FRAME_TIME);
      near(view.yaw - locked, 200 * TURN.mouseRadPerPx, `${free}: stays where it was turned`, 1e-9);
      ctx.freeCamera = null;
      let biggestStepM = 0;
      for (let i = 0; i < 240; i++) {
        const before = { ...view.eye };
        camera(fight, FRAME_TIME);
        biggestStepM = Math.max(biggestStepM, Math.hypot(view.eye.x - before.x, view.eye.z - before.z));
      }
      near(view.yaw, locked, `${free}: back on the target`);
      assert.ok(biggestStepM < 0.5, `${free}: jumped ${biggestStepM} m`);
    }
  });

  test("with a side offset the wall still pulls the camera inside the arena", () => {
    const radiusM = 10, view = settle({ ...SHOULDER, sideM: 1.5 }, { x: 0, y: 0, z: -7 }, null, radiusM);
    assert.ok(Math.hypot(view.eye.x, view.eye.z) <= radiusM - 0.39, `eye at ${JSON.stringify(view.eye)}`);
  });

  test("walking never tilts it: near or far from the target, or backed to the wall, the view's tilt is the same", () => {
    const tiltOf = (view: ArenaView) =>
      Math.atan2(view.eye.y - view.at.y, Math.hypot(view.at.x - view.eye.x, view.at.z - view.eye.z));
    for (const name of ["fp", "shoulder", "close", "high", "both"] as const) {
      const tuning = cameraTuning(`?cam=${name}`), foe = { x: 0, y: 0.7, z: 0 };
      // Unlocked in the open, held at the lock's pitch: the tilt the view is tuned for.
      const open = arena({ x: 0, y: 0.7, z: 0 }, null, 40), freeCamera = arenaCamera(open.ctx, tuning);
      open.view.pitch = tuning.lockPitchRad;
      for (let i = 0; i < 240; i++) freeCamera(open.fight, FRAME_TIME);
      const tuned = tiltOf(open.view);
      // Backed to the wall, a view that lifts over your head (wallLiftM) tilts down to look over it, on purpose.
      const atWall = tuning.wallLiftM > 0 ? [] : [[-3, 4], [-6, 7]] as const;
      for (const [meZ, radiusM] of [[-1.5, 40], [-3, 40], [-6, 40], [-12, 40], ...atWall] as const) {
        const view = settle(tuning, { x: 0, y: 0.7, z: meZ }, foe, radiusM);
        near(tiltOf(view), tuned, `${name}, ${-meZ} m off, arena ${radiusM} m`);
      }
      if (name === "fp") near(tiltOf(settle(tuning, { x: 0, y: 0.7, z: -3 }, foe)), tuning.lockPitchRad, "fp tilt");
    }
  });

  test("framing both looks halfway between the player and the target", () => {
    const view = settle(cameraTuning("?cam=both"), { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 10 });
    near(view.at.x, SHOULDER.sideM, "at x");
    near(view.at.z, 5, "at z");
  });
});

const turnFor = (ctx: BattleContext, look: number) => { (ctx.polled as { look: number }).look = look; };

describe("turning it by hand, up and down capped", () => {
  test("held arrows turn it at a steady rate; a drag by its pixels", () => {
    const { ctx, fight, view, drag } = arena({ x: 0, y: 0, z: 0 }, null);
    const camera = arenaCamera(ctx, SHOULDER);
    camera(fight, FRAME_TIME);
    const start = { yaw: view.yaw, pitch: view.pitch };
    (ctx.polled as { turn: number }).turn = 1;
    for (let i = 0; i < 30; i++) camera(fight, FRAME_TIME);
    near(view.yaw - start.yaw, TURN.yawRadPerSec * 30 * FRAME_TIME, "yaw", 1e-9);
    (ctx.polled as { turn: number }).turn = 0;
    drag.dy = -20;
    camera(fight, FRAME_TIME);
    near(view.pitch - start.pitch, -20 * TURN.mouseRadPerPx, "pitch", 1e-9);
  });

  test("held down, the eye rises to PITCH.aboveRad over you and stops; held up, it sinks to belowRad under", () => {
    const me = { x: 0, y: 0.9, z: 0 }, { ctx, fight, view } = arena(me, null);
    const camera = arenaCamera(ctx, SHOULDER);
    const turnFrames = Math.ceil(Math.PI / (TURN.pitchRadPerSec * FRAME_TIME));
    turnFor(ctx, 1);
    for (let i = 0; i < turnFrames; i++) camera(fight, FRAME_TIME);
    near(view.pitch, PITCH.aboveRad, "top");
    turnFor(ctx, -1);
    for (let i = 0; i < turnFrames; i++) {
      camera(fight, FRAME_TIME);
      assert.ok(view.eye.y >= me.y - CENTER_HEIGHT_M + FLOOR_MARGIN_M - 1e-9, `under the floor at ${view.pitch}`);
    }
    near(view.pitch, -PITCH.belowRad, "bottom");
  });

  test("a drag stops at the same caps, however far it goes", () => {
    const { ctx, fight, view, drag } = arena({ x: 0, y: 0.9, z: 0 }, null);
    const camera = arenaCamera(ctx, SHOULDER);
    drag.dy = 5000;
    camera(fight, FRAME_TIME);
    near(view.pitch, PITCH.aboveRad, "top");
    drag.dy = -5000;
    camera(fight, FRAME_TIME);
    near(view.pitch, -PITCH.belowRad, "bottom");
  });

  test("tilted under, the floor pulls the camera in instead of letting it through", () => {
    const me = { x: 0, y: 0.9, z: 0 }, { ctx, fight, view } = arena(me, null);
    const camera = arenaCamera(ctx, SHOULDER);
    view.pitch = -PITCH.belowRad;
    camera(fight, FRAME_TIME);
    assert.ok(view.eye.y >= me.y - CENTER_HEIGHT_M + FLOOR_MARGIN_M - 1e-9, "above the floor");
    assert.ok(Math.hypot(view.eye.x - SHOULDER.sideM, view.eye.z) < SHOULDER.distanceM, "pulled in");
  });

  test("in first person you look PITCH.firstPersonRad up or down at most, and the look follows the pitch", () => {
    const me = { x: 0, y: 0.7, z: 0 }, { ctx, fight, view, drag } = arena(me, null);
    const camera = arenaCamera(ctx, FP);
    for (let i = 0; i < 240; i++) camera(fight, FRAME_TIME);
    const lookUp = () => {
      const ahead = orbitBack(view.yaw, view.pitch);
      const look = { x: view.at.x - view.eye.x, y: view.at.y - view.eye.y, z: view.at.z - view.eye.z };
      const length = Math.hypot(look.x, look.y, look.z);
      near(-(look.x * ahead.x + look.y * ahead.y + look.z * ahead.z) / length, 1, "along the pitch", 1e-6);
      return Math.asin(look.y / length);
    };
    drag.dy = -5000;
    camera(fight, FRAME_TIME);
    near(lookUp(), PITCH.firstPersonRad, "up");
    drag.dy = 5000;
    camera(fight, FRAME_TIME);
    near(lookUp(), -PITCH.firstPersonRad, "down");
  });

  test("a dodge looking far up, the tilt eases back inside the third person's cap", () => {
    const { ctx, fight, view } = arena({ x: 0, y: 0.7, z: 0 }, null), dodge = dodger(fight);
    const camera = arenaCamera(ctx, FP);
    for (let i = 0; i < 240; i++) camera(fight, FRAME_TIME);
    view.pitch = -PITCH.firstPersonRad;
    dodge(true);
    let biggestStep = 0;
    for (let i = 0; i < 240; i++) {
      const before = view.pitch;
      camera(fight, FRAME_TIME);
      biggestStep = Math.max(biggestStep, Math.abs(view.pitch - before));
    }
    near(view.pitch, -PITCH.belowRad, "inside the cap");
    assert.ok(biggestStep < 0.1, `jumped ${biggestStep}`);
  });
});

describe("a dodge in first person zooms out to the close view's framing, and back", () => {
  const me = { x: 0, y: 0, z: 0 };
  const settledEye = (tuning: CameraTuning) => settle(tuning, me, null, 40).eye;
  const sameEye = (eye: Vec3, expected: Vec3, what: string) => {
    for (const axis of ["x", "y", "z"] as const) near(eye[axis], expected[axis], `${what}, ${axis}`, 1e-3);
  };

  test("from first person out to the close view, then back; a view behind you stays put", () => {
    for (const tuning of [FP, CLOSE, SHOULDER, cameraTuning("?cam=both")]) {
      const { ctx, fight, view } = arena(me, null, 40), camera = arenaCamera(ctx, tuning), dodge = dodger(fight);
      for (let i = 0; i < 240; i++) camera(fight, FRAME_TIME);
      dodge(true);
      for (let i = 0; i < 240; i++) camera(fight, FRAME_TIME);
      const what = `${tuning.distanceM} m`;
      sameEye(view.eye, settledEye(tuning === FP ? CLOSE : tuning), `rolling from ${what}`);
      dodge(false);
      for (let i = 0; i < 240; i++) camera(fight, FRAME_TIME);
      sameEye(view.eye, settledEye(tuning), `after, ${what}`);
    }
  });

  test("first person eases out to the close view's, locked or not, never the old far shoulder's", () => {
    for (const foe of [null, { x: 0, y: 0, z: 10 }]) {
      const { ctx, fight, view } = arena(me, foe, 40), camera = arenaCamera(ctx, FP), dodge = dodger(fight);
      for (let i = 0; i < 240; i++) camera(fight, FRAME_TIME);
      const flat = (distanceM: number, sideM: number) => Math.hypot(sideM, Math.cos(view.pitch) * distanceM);
      dodge(true);
      camera(fight, FRAME_TIME);
      const moved = distanceOf(view, me) - flat(FP.distanceM, FP.sideM);
      assert.ok(moved > 0 && moved < (CLOSE.distanceM - FP.distanceM) / 4, `eased, moved ${moved} (${!!foe})`);
      for (let i = 0; i < 240; i++) camera(fight, FRAME_TIME);
      if (!foe) near(distanceOf(view, me), flat(CLOSE.distanceM, CLOSE.sideM), `there (${!!foe})`, 1e-3);
      const most = Math.hypot(CLOSE.distanceM, CLOSE.sideM + CLOSE.nearSideM);
      assert.ok(distanceOf(view, me) <= most + 1e-3, `${distanceOf(view, me)} m out (${!!foe})`);
      assert.ok(distanceOf(view, me) < SHOULDER.distanceM / 2, `out to the far shoulder view (${!!foe})`);
    }
  });
});

describe("the close view over the shoulder", () => {
  const foeHeightM = 2 * CENTER_HEIGHT_M;
  // How far off the view's middle a point is, flat (left/right) and up/down, in radians.
  const offMiddle = (view: ArenaView, p: Vec3) => {
    const f = { x: view.at.x - view.eye.x, y: view.at.y - view.eye.y, z: view.at.z - view.eye.z };
    const d = { x: p.x - view.eye.x, y: p.y - view.eye.y, z: p.z - view.eye.z };
    const flatOff = Math.abs(wrapRad(Math.atan2(d.x, d.z) - Math.atan2(f.x, f.z)));
    const upOff = Math.abs(Math.atan2(d.y, Math.hypot(d.x, d.z)) - Math.atan2(f.y, Math.hypot(f.x, f.z)));
    return { flatOff, upOff };
  };
  const wrapRad = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

  test("locked, the foe stands whole in view, near or far, and your eye is never in your own head", () => {
    const aspect = 16 / 9, halfUp = CLOSE.fovRad / 2, halfFlat = Math.atan(Math.tan(halfUp) * aspect);
    for (const meZ of [-1.2, -2, -4, -8, -14]) {
      const me = { x: 0, y: CENTER_HEIGHT_M, z: meZ }, foe = { x: 0, y: CENTER_HEIGHT_M, z: 0 };
      const view = settle(CLOSE, me, foe, 20);
      assert.ok(!insideSelf(view.eye, me), `${-meZ} m: in your head`);
      for (const y of [0, foeHeightM]) {
        const { flatOff, upOff } = offMiddle(view, { ...foe, y });
        assert.ok(flatOff < halfFlat * 0.8 && upOff < halfUp * 0.9, `${-meZ} m, foe at ${y} m: off screen`);
      }
    }
  });

  test("locked with the foe at sword's reach, the eye slides out its side so your head doesn't hide the foe", () => {
    const foe = { x: 0, y: CENTER_HEIGHT_M, z: 0 };
    const far = settle(CLOSE, { x: 0, y: CENTER_HEIGHT_M, z: -8 }, foe);
    near(far.eye.x, CLOSE.sideM, "far: the view's own side");
    const me = { x: 0, y: CENTER_HEIGHT_M, z: -1.3 }, view = settle(CLOSE, me, foe);
    // Out its own side: the view may have turned a little round you too (the foe pressed against you).
    const sideOf = (v: ArenaView) => (v.eye.x - me.x) * Math.cos(v.yaw) - (v.eye.z - me.z) * Math.sin(v.yaw);
    near(sideOf(view), CLOSE.sideM + CLOSE.nearSideM, "near: further out");
    // Your head is left of the foe (the eye is out to your right).
    const apart = offMiddle(view, { ...me, y: me.y + 0.5 }).flatOff - offMiddle(view, foe).flatOff;
    assert.ok(apart > 0.1, `your head and the foe only ${apart} rad apart`);
  });

  // For Honor's framing: just over your right shoulder, you a little left of the middle, the foe past you right of you.
  test("you stand near the middle of the frame, nudged a little left; the foe past you, at the middle or right", () => {
    const aspect = 16 / 9, halfFlat = Math.atan(Math.tan(CLOSE.fovRad / 2) * aspect);
    // Signed, in radians: below zero is left of the view's middle.
    const across = (view: ArenaView, p: Vec3) => {
      const right = { x: Math.cos(view.yaw), z: -Math.sin(view.yaw) };
      const d = { x: p.x - view.eye.x, z: p.z - view.eye.z }, f = { x: view.at.x - view.eye.x, z: view.at.z - view.eye.z };
      const side = (v: { x: number; z: number }) => v.x * right.x + v.z * right.z;
      const ahead = (v: { x: number; z: number }) => v.x * Math.sin(view.yaw) + v.z * Math.cos(view.yaw);
      return Math.atan2(side(d), ahead(d)) - Math.atan2(side(f), ahead(f));
    };
    const foe = { x: 0, y: CENTER_HEIGHT_M, z: 0 };
    for (const meZ of [-1.3, -2, -4, -8]) {
      const me = { x: 0, y: CENTER_HEIGHT_M, z: meZ }, view = settle(CLOSE, me, foe);
      const share = across(view, me) / halfFlat;
      assert.ok(share < -0.05 && share > -0.3, `${-meZ} m: you're ${share} of the way to the frame's edge`);
      assert.ok(across(view, foe) > across(view, me), `${-meZ} m: the foe isn't right of you`);
      assert.ok(across(view, foe) > -0.03, `${-meZ} m: the foe ${across(view, foe)} rad left of the middle`);
    }
    const alone = { x: 0, y: CENTER_HEIGHT_M, z: 0 }, view = settle(CLOSE, alone, null);
    const share = across(view, alone) / halfFlat;
    assert.ok(share < -0.05 && share > -0.25, `unlocked: ${share} of the way to the edge (just left of the middle)`);
  });

  // The user asked for it "even closer": For Honor's camera hugs the shoulder, about two metres back.
  test("it hugs your shoulder: about two metres back, the eye within a metre of your side", () => {
    assert.ok(CLOSE.distanceM >= 1.8 && CLOSE.distanceM <= 2.3, `${CLOSE.distanceM} m back`);
    assert.ok(CLOSE.sideM > 0 && CLOSE.sideM + CLOSE.nearSideM <= 1, `${CLOSE.sideM} + ${CLOSE.nearSideM} m out`);
  });

  test("a fairly wide view, for the others in a group fight", () => {
    assert.ok(CLOSE.fovRad >= 68 * DEG && CLOSE.fovRad <= FP.fovRad, `${CLOSE.fovRad / DEG}°`);
  });

  // The arenas' standing stones stand just past the edge: the eye never goes out among them. Pinned there, it lifts up
  // over your head, looking down past it at the foe (never into your head); with a little room it's still behind you.
  test("backed to the wall, it stays inside the arena whichever way you face, coming in, not out beside you", () => {
    const radiusM = 6;
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * 2 * Math.PI, me = { x: Math.sin(a) * 5.5, y: CENTER_HEIGHT_M, z: Math.cos(a) * 5.5 };
      const view = settle(CLOSE, me, { x: 0, y: CENTER_HEIGHT_M, z: 0 }, radiusM);
      assert.ok(Math.hypot(view.eye.x, view.eye.z) <= radiusM - 0.39, `${k}: eye at ${JSON.stringify(view.eye)}`);
      assert.ok(Math.hypot(view.eye.x - me.x, view.eye.z - me.z) < 0.5, `${k}: out beside you`);
    }
    const roomy = { x: 0, y: CENTER_HEIGHT_M, z: -2.5 }, view = settle(CLOSE, roomy, null, radiusM);
    assert.ok(!insideSelf(view.eye, roomy), "2.5 m from the wall: still behind you");
    assert.ok(Math.hypot(view.eye.x, view.eye.z) <= radiusM - 0.39, "and inside");
  });
});

describe("backed to the arena's wall, the close view lifts over your head instead of into it", () => {
  const RADIUS_M = 6, foe = { x: 0, y: CENTER_HEIGHT_M, z: 0 };
  /** Your head's top, and a ball round your head the eye never enters. */
  const headTop = (me: Vec3) => me.y + CENTER_HEIGHT_M;
  const inHead = (eye: Vec3, me: Vec3) => Math.hypot(eye.x - me.x, eye.y - (me.y + 0.6), eye.z - me.z) < 0.45;
  const tiltOf = (view: ArenaView) =>
    Math.atan2(view.eye.y - view.at.y, Math.hypot(view.at.x - view.eye.x, view.at.z - view.eye.z));
  const inView = (view: ArenaView, p: Vec3) => {
    const aspect = 16 / 9, halfUp = view.fovRad / 2, halfFlat = Math.atan(Math.tan(halfUp) * aspect);
    const f = { x: view.at.x - view.eye.x, y: view.at.y - view.eye.y, z: view.at.z - view.eye.z };
    const d = { x: p.x - view.eye.x, y: p.y - view.eye.y, z: p.z - view.eye.z };
    const flatOff = Math.abs(Math.atan2(Math.sin(Math.atan2(d.x, d.z) - Math.atan2(f.x, f.z)),
      Math.cos(Math.atan2(d.x, d.z) - Math.atan2(f.x, f.z))));
    const upOff = Math.abs(Math.atan2(d.y, Math.hypot(d.x, d.z)) - Math.atan2(f.y, Math.hypot(f.x, f.z)));
    return flatOff < halfFlat * 0.9 && upOff < halfUp * 0.95;
  };

  test("pinned, the eye is above your head, out of it (your body drawn), and looks down at the whole foe", () => {
    const open = settle(CLOSE, { x: 0, y: CENTER_HEIGHT_M, z: -2 }, foe, 40);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * 2 * Math.PI, me = { x: Math.sin(a) * 5.6, y: CENTER_HEIGHT_M, z: Math.cos(a) * 5.6 };
      const view = settle(CLOSE, me, { x: me.x * 0.6, y: foe.y, z: me.z * 0.6 }, RADIUS_M);
      const what = `${k}: eye ${JSON.stringify(view.eye)}`;
      assert.ok(view.eye.y > headTop(me) + 0.4, `${what}: not over your head`);
      assert.ok(!insideSelf(view.eye, me), `${what}: in first person`);
      assert.ok(Math.hypot(view.eye.x, view.eye.z) <= RADIUS_M - 0.39, `${what}: out among the stones`);
      assert.ok(tiltOf(view) > tiltOf(open) + 10 * DEG, `${what}: not looking down over your head`);
      assert.ok(tiltOf(view) < CLOSE.fovRad / 2 - 5 * DEG, `${what}: only the floor in view, no horizon`);
      const foeAt = { x: me.x * 0.6, y: foe.y, z: me.z * 0.6 };
      for (const y of [foe.y - CENTER_HEIGHT_M, foe.y + CENTER_HEIGHT_M]) {
        assert.ok(inView(view, { ...foeAt, y }), `${what}: the foe at ${y} m is off screen`);
      }
    }
  });

  test("with room behind you nothing lifts: the open framing exactly", () => {
    const me = { x: 0, y: CENTER_HEIGHT_M, z: -2 };
    const small = settle(CLOSE, me, foe, 40), none = settle({ ...CLOSE, wallLiftM: 0 }, me, foe, 40);
    for (const axis of ["x", "y", "z"] as const) {
      near(small.eye[axis], none.eye[axis], `eye ${axis}`);
      near(small.at[axis], none.at[axis], `at ${axis}`);
    }
  });

  test("walking back to the wall and away, it eases up and down with no snap, never in your head or the stones", () => {
    const me = { x: 0, y: CENTER_HEIGHT_M, z: -1 }, target = { x: 0, y: CENTER_HEIGHT_M, z: 1.5 };
    const { ctx, fight, view } = arena(me, target, RADIUS_M), camera = arenaCamera(ctx, CLOSE);
    const body = fight.world.first(LocalPlayer, Body)![2].pos;
    for (let i = 0; i < 240; i++) camera(fight, FRAME_TIME);
    const stepM = PLAYER.moveSpeed * FRAME_TIME, lookOf = () => {
      const l = Math.hypot(view.at.x - view.eye.x, view.at.y - view.eye.y, view.at.z - view.eye.z);
      return { x: (view.at.x - view.eye.x) / l, y: (view.at.y - view.eye.y) / l, z: (view.at.z - view.eye.z) / l };
    };
    let highest = -Infinity;
    const walk = (dz: number, frames: number) => {
      for (let i = 0; i < frames; i++) {
        const eye = { ...view.eye }, look = lookOf();
        body.z = Math.max(-(RADIUS_M - PLAYER.radius), body.z + dz);
        target.z = body.z + 2.5;
        camera(fight, FRAME_TIME);
        const moved = Math.hypot(view.eye.x - eye.x, view.eye.y - eye.y, view.eye.z - eye.z), l = lookOf();
        const turned = Math.acos(Math.min(1, look.x * l.x + look.y * l.y + look.z * l.z));
        assert.ok(moved < 2.5 * stepM, `frame ${i}: the eye jumped ${moved} m`);
        // Backing in at a full run (6 m/s) it tilts about 2° a frame at most: a steady sweep, not a snap.
        assert.ok(turned < 2.5 * DEG, `frame ${i}: the view turned ${turned / DEG}°`);
        assert.ok(!inHead(view.eye, body), `frame ${i}: the eye in your head ${JSON.stringify(view.eye)}`);
        // Backing in at a run, the eye comes in quickly but over frames: it may cut into the wall's margin, never past it.
        assert.ok(Math.hypot(view.eye.x, view.eye.z) <= Math.max(RADIUS_M - 0.15, Math.hypot(body.x, body.z)) + 1e-9, `frame ${i}: out among the stones, past you`);
        highest = Math.max(highest, view.eye.y);
      }
    };
    const openY = view.eye.y;
    walk(-stepM, 120);
    for (let i = 0; i < 120; i++) camera(fight, FRAME_TIME);
    assert.ok(view.eye.y > headTop(body) + 0.4, "pinned: over your head");
    walk(stepM, 120);
    for (let i = 0; i < 240; i++) camera(fight, FRAME_TIME);
    near(view.eye.y, openY, "away from the wall: back to the open framing", 1e-3);
    assert.ok(highest > openY + 0.5, "it lifted");
  });

  test("pinned while the foe circles you, the view swings round smoothly, never into your head or the stones", () => {
    const me = { x: 0, y: CENTER_HEIGHT_M, z: -(RADIUS_M - PLAYER.radius) }, foeAt = { x: 0, y: CENTER_HEIGHT_M, z: 0 };
    const { ctx, fight, view } = arena(me, foeAt, RADIUS_M), camera = arenaCamera(ctx, CLOSE);
    const target = fight.world.require(ctx.lock!, Body).pos;
    const place = (a: number) => Object.assign(target, { x: me.x + Math.sin(a) * 2.5, z: me.z + Math.cos(a) * 2.5 });
    place(0);
    for (let i = 0; i < 240; i++) camera(fight, FRAME_TIME);
    // Walking round you at 3 m/s, from in front of you to along the wall on either side.
    for (let i = 0; i <= 120; i++) {
      const eye = { ...view.eye };
      place(Math.sin((i / 120) * 2 * Math.PI) * 1.4);
      camera(fight, FRAME_TIME);
      const moved = Math.hypot(view.eye.x - eye.x, view.eye.y - eye.y, view.eye.z - eye.z);
      assert.ok(moved < 0.1, `frame ${i}: the eye jumped ${moved} m`);
      assert.ok(!inHead(view.eye, me), `frame ${i}: the eye in your head ${JSON.stringify(view.eye)}`);
      assert.ok(Math.hypot(view.eye.x, view.eye.z) <= Math.hypot(me.x, me.z) + 1e-9, `frame ${i}: past you`);
    }
  });

  test("first person and the dev presets without a lift still come in along their line", () => {
    const me = { x: 0, y: CENTER_HEIGHT_M, z: -5.6 };
    assert.equal(FP.wallLiftM, 0);
    assert.equal(insideSelf(settle(FP, me, foe, RADIUS_M).eye, me), true);
    assert.equal(CAMERA_VIEWS.shoulder.wallLiftM, 0);
  });

  // Aiming drops the lift (the rest is in camera.wallaim.test.ts): the eye comes down into first person, still inside.
  test("aiming backed to the wall, the view drops into first person, inside the arena", () => {
    const me = { x: 0, y: CENTER_HEIGHT_M, z: -5.6 };
    const { ctx, fight, view } = arena(me, foe, RADIUS_M), camera = arenaCamera(ctx, CLOSE);
    ctx.freeCamera = "aim";
    for (let i = 0; i < 240; i++) camera(fight, FRAME_TIME);
    assert.ok(Math.hypot(view.eye.x, view.eye.z) <= RADIUS_M - 0.39, `eye ${JSON.stringify(view.eye)}`);
    assert.ok(insideSelf(view.eye, me), "not in first person");
  });

  test("aiming backed to the wall, the view drops the lift and tilts as it does in the open", () => {
    const aimTilt = (me: Vec3, radiusM: number) => {
      const { ctx, fight, view } = arena(me, foe, radiusM), camera = arenaCamera(ctx, CLOSE);
      ctx.freeCamera = "aim";
      for (let i = 0; i < 240; i++) {
        // Facing the middle at the lock's pitch, as a chant opened there would.
        Object.assign(view, { yaw: Math.atan2(-me.x, -me.z), pitch: CLOSE.lockPitchRad });
        camera(fight, FRAME_TIME);
      }
      return { tilt: tiltOf(view), eye: { ...view.eye } };
    };
    const open = aimTilt({ x: 0, y: CENTER_HEIGHT_M, z: -2 }, 40);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * 2 * Math.PI, me = { x: Math.sin(a) * 5.6, y: CENTER_HEIGHT_M, z: Math.cos(a) * 5.6 };
      const wall = aimTilt(me, RADIUS_M);
      near(wall.tilt, open.tilt, `${k}: aim tilt at the wall (${wall.tilt / DEG}°) vs the open (${open.tilt / DEG}°)`, 0.5 * DEG);
      assert.ok(wall.eye.y < headTop(me), `${k}: the aim view kept the lift over your head`);
      assert.ok(insideSelf(wall.eye, me), `${k}: the aim view isn't first person`);
    }
  });
});

describe("first person", () => {
  const me = { x: 0, y: 0.7, z: 0 };

  test("the eye is just behind the player's own eyes, inside the body (so it's hidden)", () => {
    const { ctx, fight, view } = arena(me, null);
    const camera = arenaCamera(ctx, FP);
    for (let i = 0; i < 240; i++) camera(fight, FRAME_TIME);
    near(view.eye.y, me.y + FP.orbitHeightM + orbitBack(view.yaw, view.pitch).y * FP.distanceM, "eye height");
    near(view.fovRad, FP.fovRad, "fov");
    assert.equal(insideSelf(view.eye, me), true);
    assert.equal(insideSelf(settle(SHOULDER, me, null).eye, me), false);
    assert.equal(insideSelf(settle(SHOULDER, me, { x: 0, y: 0.7, z: 5 }).eye, me), false);
  });

  test("running, the eye stays fixed to the body, with no trail; out of first person the trail eases in", () => {
    const inFirstPerson = () => {
      const { ctx, fight, view } = arena({ ...me }, null), dodge = dodger(fight);
      const camera = arenaCamera(ctx, FP), body = fight.world.first(LocalPlayer, Body)![2].pos;
      for (let i = 0; i < 240; i++) camera(fight, FRAME_TIME);
      return { dodge, view, body, frame: () => camera(fight, FRAME_TIME) };
    };
    const running = inFirstPerson(), standing = inFirstPerson(), stepM = PLAYER.moveSpeed * FRAME_TIME;
    const trailM = () => running.view.eye.z - running.body.z - (standing.view.eye.z - standing.body.z);
    const frame = () => {
      running.body.z += stepM;
      running.frame();
      standing.frame();
    };
    for (let i = 0; i < 60; i++) {
      frame();
      near(trailM(), 0, `frame ${i}: the eye trails`);
    }
    running.dodge(true);
    standing.dodge(true);
    for (let i = 0; i < 240; i++) {
      const before = trailM();
      frame();
      assert.ok(Math.abs(trailM() - before) < stepM, `frame ${i}: the trail jumped ${trailM() - before} m`);
    }
    assert.ok(trailM() < -stepM, `third person still trails: ${trailM()} m`);
  });

  test("it follows the body as drawn, between the fight's last two steps", () => {
    const { ctx, fight, view } = arena({ ...me }, null);
    const camera = arenaCamera(ctx, FP), [e, , body] = fight.world.first(LocalPlayer, Body)!;
    for (let i = 0; i < 240; i++) camera(fight, FRAME_TIME);
    const standing = view.eye.z - body.pos.z;
    ctx.blend.keep(fight.world, [e]);
    body.pos.z += 1;
    ctx.blend.alpha = 0.25;
    camera(fight, FRAME_TIME);
    near(view.eye.z, me.z + 0.25 + standing, "a quarter of the way into the step");
  });

  test("locked, it looks at the target", () => {
    const { ctx, fight, view } = arena(me, { x: 3, y: 0.7, z: 4 });
    const camera = arenaCamera(ctx, FP);
    for (let i = 0; i < 240; i++) camera(fight, FRAME_TIME);
    near(Math.atan2(view.at.x - view.eye.x, view.at.z - view.eye.z), Math.atan2(3, 4), "toward the target");
  });
});

describe("pressed against the arena's wall, first person or the close view", () => {
  before(() => initPhysics());
  const RADIUS_M = 10;
  const STATUE: EnemyDef = {
    id: "wild-boar", name: "Statue", maxHp: 100, stats: BASE_STATS, radius: 0.5, walkSpeed: 0, turnRate: 0,
    poise: 1000, poiseRegen: 0, staggerTime: 1, attacks: {},
  };

  function walkedToWall(angle: number): Fight {
    const fight = new Fight({
      arena: { id: "test", radius: RADIUS_M, look: "forest-clearing" },
      players: [{
        at: { x: 0, y: 0.05, z: 0 }, vitals: { hp: maxHpOf(BASE_STATS), stamina: staminaMaxOf(BASE_STATS) },
        stats: BASE_STATS, core: newCore(), burden: "light", book: [],
        gear: { bag: emptyBag(), pack: packFor(null), quiver: packFor(null), equipment: emptyEquipment() },
      }],
      enemies: [{ def: STATUE, at: { x: -6 * Math.sin(angle), y: 0.05, z: -6 * Math.cos(angle) }, yaw: 0 }],
    });
    const out = { ...copyInput(IDLE_INPUT), moveX: Math.sin(angle), moveZ: Math.cos(angle) };
    for (let s = 0; s < 180; s++) fight.step([out]);
    fight.world.add(fight.players[0]!, LocalPlayer, true);
    return fight;
  }

  function centreLineMeets(eye: Vec3, at: Vec3): Vec3 {
    const length = Math.hypot(at.x - eye.x, at.y - eye.y, at.z - eye.z);
    const d = { x: (at.x - eye.x) / length, y: (at.y - eye.y) / length, z: (at.z - eye.z) / length };
    const A = d.x * d.x + d.z * d.z, B = eye.x * d.x + eye.z * d.z, C = eye.x * eye.x + eye.z * eye.z - RADIUS_M ** 2;
    const t = Math.min(d.y < 0 ? eye.y / -d.y : Infinity, (-B + Math.sqrt(B * B - A * C)) / A);
    return { x: eye.x + d.x * t, y: eye.y + d.y * t, z: eye.z + d.z * t };
  }

  test("whichever way you look, the eye stays inside, and the aim is the spot the crosshair shows", () => {
    for (const [tuning, angle] of [FP, CLOSE].flatMap((t) => [0, 1, 2.5, 4].map((a) => [t, a] as const))) {
      const fight = walkedToWall(angle), me = fight.world.require(fight.players[0]!, Body).pos;
      const wallAngle = Math.atan2(me.x, me.z);
      assert.ok(Math.hypot(me.x, me.z) > RADIUS_M - PLAYER.radius - 0.05, `not at the wall: ${JSON.stringify(me)}`);
      const { ctx } = arena(me, null, RADIUS_M), view = ctx.view;
      ctx.freeCamera = "aim";
      const camera = arenaCamera(ctx, tuning);
      for (const turned of [Math.PI, 0.75 * Math.PI, 0.5 * Math.PI, -0.5 * Math.PI, 0]) {
        for (const pitchDeg of [-80, -40, -10, 0, 20, 80]) {
          Object.assign(view, { yaw: wallAngle + turned, pitch: pitchDeg * DEG });
          for (let i = 0; i < 10; i++) camera(fight, FRAME_TIME);
          const what = `${tuning.distanceM} m back, at ${angle}, turned ${turned}, pitch ${pitchDeg}`;
          assert.ok(Math.hypot(view.eye.x, view.eye.z) < RADIUS_M, `${what}: eye ${JSON.stringify(view.eye)}`);
          const spot = centreLineMeets(view.eye, view.at);
          if ((spot.x - me.x) * Math.sin(view.yaw) + (spot.z - me.z) * Math.cos(view.yaw) < CROSSHAIR_MIN_M) continue;
          const { at } = playerAim(ctx, [], me, RADIUS_M).aim;
          for (const axis of ["x", "y", "z"] as const) near(at[axis], spot[axis], `${what}: aim ${axis}`, 1e-6);
        }
      }
    }
  });
});

describe("blocksView", () => {
  const eye = { x: 0, y: 4.5, z: -8 }, foe = { x: 0, y: 0, z: 2 }, heightM = 1.8, foeHeightM = 1.4;
  const feetAt = (t: number): Vec3 => ({ x: 0, y: 0, z: eye.z + (foe.z - eye.z) * t });

  test("a fighter that hides any of the target's height from the eye blocks it", () => {
    assert.equal(blocksView(eye, feetAt(0.8), heightM, foe, foeHeightM), true);
    assert.equal(blocksView(eye, feetAt(0.7), heightM, foe, foeHeightM), true);
  });

  test("off to the side, under the line, behind the eye or past the target, it doesn't", () => {
    assert.equal(blocksView(eye, { ...feetAt(0.8), x: 1 }, heightM, foe, foeHeightM), false);
    assert.equal(blocksView(eye, feetAt(0.3), heightM, foe, foeHeightM), false);
    assert.equal(blocksView(eye, feetAt(-0.2), heightM, foe, foeHeightM), false);
    assert.equal(blocksView(eye, feetAt(1.2), heightM, foe, foeHeightM), false);
  });
});
