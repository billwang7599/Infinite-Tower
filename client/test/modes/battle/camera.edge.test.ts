import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { Body, Enemy, Fighter, newWielder, Wielder, World, type EnemyData, type Entity, type Vec3 } from "@infinite-tower/shared";
import type { Fight } from "@infinite-tower/shared/fight";
import { LocalPlayer } from "../../../src/modes/components.js";
import { Blend, type BattleContext } from "../../../src/modes/battle/context.js";
import { arenaCamera, blocksView, CAMERA_SWING, CAMERA_VIEWS, type ArenaView } from "../../../src/modes/battle/camera.js";

// Backed to the arena's edge in the close view, the eye has no room behind you. It used to crane up over your head and
// look ahead: on film, a sword tip and a lot of ground, your fighter under the frame (n3-play e1-* shots). Pinned or
// backing in, with a locked foe anywhere from 1.2 to 16 m off, armed or a beast: your head, shoulders and sword arm and
// the whole foe stay on a 16:9 frame, the foe not behind you, and the view never jumps or whips round.

const FRAME_TIME = 1 / 60;
const RADIUS_M = 16;
/** Pressed to the wall as a body can stand (the browser: 0.36 m in from a 16 m arena's edge). */
const PINNED_M = RADIUS_M - 0.36;
/** The player's body (shared PLAYER: 1.4 m tall) and two foes: a Kobold Swordsman and a Wild Boar. */
const ME = { center: 0.7, height: 1.4 };
const KOBOLD = { center: 0.5, height: 1.3, armed: true, top: 1.75 } as const;
const BOAR = { center: 0.86, height: 1.0, armed: false, top: 1.0 } as const;
type Foe = typeof KOBOLD | typeof BOAR;
const FOES_M = [1.2, 1.6, 2.4, 3.5, 5, 7, 10, 13, 16];
/** Inside the frame, a little in from its edges (±1); the foe's bar runs along the bottom, about -0.87. */
const EDGE = 0.95, BOTTOM = -0.85;
/** Walking pace (shared PLAYER.moveSpeed). */
const WALK_MPS = 6;
/** The most the eye may move in a frame: a little over walking with you, never a jump. */
const EYE_STEP_MOST_M = 0.2;
const TURN_MOST_RAD = CAMERA_SWING.maxTurnRadPerSec * FRAME_TIME + 1e-6;
/**
 * Crossing over you to your other side, you (and an armed foe's raised blade, at the top edge) may leave the frame this
 * many frames in a row (a third of a second): measured 17-19 at 2-3 m.
 */
const CROSSING_MOST = 20;

function arena(foeKind: Foe) {
  const world = new World();
  const add = (center: number, height: number, side: number): Entity => {
    const e = world.spawn();
    world.add(e, Body, { pos: { x: 0, y: center, z: 0 }, vel: { x: 0, y: 0, z: 0 }, centerHeight: center, collider: 0 });
    world.add(e, Fighter, { team: side > 0 ? "player" : "enemy", side, radius: 0.35, heightM: height } as never);
    return e;
  };
  const self = add(ME.center, ME.height, 1);
  world.add(self, LocalPlayer, true);
  const lock = add(foeKind.center, foeKind.height, -1);
  world.add(lock, Enemy, {} as EnemyData);
  if (foeKind.armed) world.add(lock, Wielder, newWielder({ rightHand: "sword", leftHand: null, active: "rightHand" }, 0.7));
  const close = CAMERA_VIEWS.close;
  const view: ArenaView = { yaw: 0, pitch: close.lockPitchRad, fovRad: close.fovRad, eye: { x: 0, y: 0, z: 0 }, at: { x: 0, y: 0, z: 0 } };
  const ctx = {
    view, lock, freeCamera: null, blend: new Blend(), actions: { lookDelta: () => ({ dx: 0, dy: 0 }) },
    polled: { held: new Set(), pressed: [], flicks: [], move: { x: 0, z: 0 }, turn: 0, look: 0, dragging: false, zoom: 0 },
    settings: { camera: { get: () => ({ sensitivity: 1 }) } },
  };
  const fight = { world, arena: { radius: RADIUS_M } } as unknown as Fight;
  const camera = arenaCamera(ctx as unknown as BattleContext, close);
  const me = world.require(self, Body).pos, foe = world.require(lock, Body).pos;
  /** You `outM` from the middle at angle `a`, the foe `foeM` off toward the middle, turned `offRad` off straight in. */
  const stand = (a: number, outM: number, foeM: number, offRad = 0) => {
    Object.assign(me, { x: Math.sin(a) * outM, z: Math.cos(a) * outM });
    const inward = a + Math.PI + offRad;
    Object.assign(foe, { x: me.x + Math.sin(inward) * foeM, z: me.z + Math.cos(inward) * foeM });
  };
  return { view, me, foe, stand, frame: () => camera(fight, FRAME_TIME) };
}

/** Where a point lands on a 16:9 frame: across and up as shares of the half width and height (±1 the edges). */
function onFrame(view: ArenaView, p: Vec3): { across: number; up: number } {
  const f = { x: view.at.x - view.eye.x, y: view.at.y - view.eye.y, z: view.at.z - view.eye.z };
  const fl = Math.hypot(f.x, f.y, f.z), fw = { x: f.x / fl, y: f.y / fl, z: f.z / fl };
  const rl = Math.hypot(fw.z, fw.x), right = { x: fw.z / rl, y: 0, z: -fw.x / rl };
  const up = { x: right.z * fw.y, y: right.x * fw.z - right.z * fw.x, z: -right.x * fw.y };
  const d = { x: p.x - view.eye.x, y: p.y - view.eye.y, z: p.z - view.eye.z };
  const depth = d.x * fw.x + d.y * fw.y + d.z * fw.z, t = Math.tan(view.fovRad / 2);
  if (depth <= 1e-6) return { across: Infinity, up: -Infinity };
  return { across: (d.x * right.x + d.y * right.y + d.z * right.z) / depth / ((t * 16) / 9), up: (d.x * up.x + d.y * up.y + d.z * up.z) / depth / t };
}

const inFrame = (p: { across: number; up: number }, bottom = -EDGE) => Math.abs(p.across) <= EDGE && p.up <= EDGE && p.up >= bottom;

/** Your head, both shoulders and your sword hand (right, held out in front), facing the foe. */
function myParts(me: Vec3, foe: Vec3): Record<string, Vec3> {
  const tx = foe.x - me.x, tz = foe.z - me.z, n = Math.hypot(tx, tz), fx = tx / n, fz = tz / n, rx = fz, rz = -fx;
  const feet = me.y - ME.center, at = (side: number, ahead: number, y: number) =>
    ({ x: me.x + rx * side + fx * ahead, y: feet + y, z: me.z + rz * side + fz * ahead });
  return { head: at(0, 0, 1.3), "left shoulder": at(-0.2, 0, 1.1), "right shoulder": at(0.2, 0, 1.1), "sword hand": at(0.3, 0.35, 0.9) };
}

/** The foe's feet and top (an armed one's blade raised overhead), its middle and either side. */
function foeParts(foe: Vec3, me: Vec3, kind: Foe): Record<string, Vec3> {
  const tx = foe.x - me.x, tz = foe.z - me.z, n = Math.hypot(tx, tz), rx = tz / n, rz = -tx / n;
  const feet = foe.y - kind.center, at = (side: number, y: number) => ({ x: foe.x + rx * side, y: feet + y, z: foe.z + rz * side });
  return { feet: at(0, 0), top: at(0, kind.top), "left side": at(-0.35, kind.height / 2), "right side": at(0.35, kind.height / 2) };
}

function framingFaults(s: ReturnType<typeof arena>, kind: Foe): string[] {
  const faults: string[] = [];
  for (const [name, p] of Object.entries(myParts(s.me, s.foe))) {
    const f = onFrame(s.view, p);
    if (!inFrame(f)) faults.push(`your ${name} off the frame (${f.across.toFixed(2)}, ${f.up.toFixed(2)})`);
  }
  for (const [name, p] of Object.entries(foeParts(s.foe, s.me, kind))) {
    const f = onFrame(s.view, p);
    if (!inFrame(f, BOTTOM)) faults.push(`the foe's ${name} off the frame (${f.across.toFixed(2)}, ${f.up.toFixed(2)})`);
  }
  const feet = (p: Vec3, c: number) => ({ ...p, y: p.y - c });
  if (blocksView(s.view.eye, feet(s.me, ME.center), ME.height, feet(s.foe, kind.center), kind.height)) faults.push("the foe behind you");
  return faults;
}

/** The frame-to-frame watch: how far the eye moved and how far the look turned, at most. */
function watch(s: ReturnType<typeof arena>) {
  const dir = () => {
    const f = { x: s.view.at.x - s.view.eye.x, y: s.view.at.y - s.view.eye.y, z: s.view.at.z - s.view.eye.z }, n = Math.hypot(f.x, f.y, f.z);
    return { x: f.x / n, y: f.y / n, z: f.z / n };
  };
  let eye = { ...s.view.eye }, look = dir();
  const most = { step: 0, turn: 0, fov: 0 };
  let fov = s.view.fovRad;
  return {
    most,
    frame() {
      s.frame();
      const now = dir();
      most.step = Math.max(most.step, Math.hypot(s.view.eye.x - eye.x, s.view.eye.y - eye.y, s.view.eye.z - eye.z));
      most.turn = Math.max(most.turn, Math.acos(Math.min(1, look.x * now.x + look.y * now.y + look.z * now.z)));
      most.fov = Math.max(most.fov, Math.abs(s.view.fovRad - fov));
      eye = { ...s.view.eye };
      look = now;
      fov = s.view.fovRad;
    },
  };
}

const SPOTS = [0, 1, 2, 3, 4, 5].map((k) => (k / 6) * 2 * Math.PI + 0.3);

describe("backed to the arena's edge, you and the locked foe stay on screen", () => {
  for (const kind of [KOBOLD, BOAR]) {
    const what = kind.armed ? "an armed foe" : "a beast";
    test(`pinned, ${what} 1.2 to 16 m off, straight in or off to a side: you and it on the frame, it not behind you`, () => {
      const faults: string[] = [];
      for (const foeM of FOES_M) {
        for (const [k, a] of SPOTS.entries()) {
          for (const off of [0, 0.4, -0.4]) {
            const s = arena(kind);
            s.stand(a, PINNED_M, foeM, off);
            for (let i = 0; i < 240; i++) s.frame();
            for (const f of framingFaults(s, kind)) faults.push(`${foeM} m, spot ${k}, ${off}: ${f}`);
          }
        }
      }
      assert.deepEqual(faults.slice(0, 12), [], `${faults.length} faults`);
    });

    test(`backing into the edge at walking pace, ${what} 1.2 to 16 m off: on the frame every frame, no jump, no whip`, () => {
      const faults: string[] = [];
      for (const foeM of FOES_M) {
        for (const [k, a] of SPOTS.slice(0, 3).entries()) {
          const s = arena(kind);
          let out = PINNED_M - 6;
          s.stand(a, out, foeM);
          for (let i = 0; i < 240; i++) s.frame();
          const w = watch(s);
          while (out < PINNED_M) {
            out = Math.min(PINNED_M, out + WALK_MPS * FRAME_TIME);
            s.stand(a, out, foeM);
            w.frame();
            for (const f of framingFaults(s, kind)) faults.push(`${foeM} m, spot ${k}, ${(RADIUS_M - out).toFixed(2)} m from the edge: ${f}`);
          }
          for (let i = 0; i < 90; i++) w.frame();
          if (w.most.step > EYE_STEP_MOST_M) faults.push(`${foeM} m, spot ${k}: the eye jumped ${w.most.step.toFixed(2)} m`);
          if (w.most.turn > TURN_MOST_RAD) faults.push(`${foeM} m, spot ${k}: the look turned ${((w.most.turn * 180) / Math.PI).toFixed(1)}° in a frame`);
        }
      }
      assert.deepEqual(faults.slice(0, 12), [], `${faults.length} faults`);
    });

    test(`pinned, ${what} charging in from 16 m to 1.2 m and backing off: on the frame, no jump, no whip`, () => {
      const faults: string[] = [];
      for (const [k, a] of SPOTS.slice(0, 3).entries()) {
        const s = arena(kind);
        s.stand(a, PINNED_M, 16);
        for (let i = 0; i < 240; i++) s.frame();
        const w = watch(s);
        // In at 8 m/s, a pause, out at 4 m/s, then a lunge in and out once a second.
        let m = 16;
        while (m > 1.2) { m = Math.max(1.2, m - 8 * FRAME_TIME); s.stand(a, PINNED_M, m); w.frame(); faults.push(...framingFaults(s, kind).map((f) => `in, ${m.toFixed(1)} m, spot ${k}: ${f}`)); }
        for (let i = 0; i < 60; i++) w.frame();
        while (m < 8) { m = Math.min(8, m + 4 * FRAME_TIME); s.stand(a, PINNED_M, m); w.frame(); faults.push(...framingFaults(s, kind).map((f) => `out, ${m.toFixed(1)} m, spot ${k}: ${f}`)); }
        for (let i = 0; i < 240; i++) { s.stand(a, PINNED_M, 2.6 - 1.4 * Math.cos((i / 60) * 2 * Math.PI)); w.frame(); }
        if (w.most.step > EYE_STEP_MOST_M) faults.push(`spot ${k}: the eye jumped ${w.most.step.toFixed(2)} m`);
        if (w.most.turn > TURN_MOST_RAD) faults.push(`spot ${k}: the look turned ${((w.most.turn * 180) / Math.PI).toFixed(1)}° in a frame`);
      }
      assert.deepEqual(faults.slice(0, 12), [], `${faults.length} faults`);
    });

    test(`pinned with ${what} 3 m off, walking sideways along the edge, then stepping away from it: no jump, no whip`, () => {
      const faults: string[] = [];
      for (const foeM of [1.6, 3, 8]) {
        const s = arena(kind), a0 = 0.9;
        s.stand(a0, PINNED_M, foeM);
        for (let i = 0; i < 240; i++) s.frame();
        const w = watch(s);
        // Along the edge (the foe keeping pace in front), 4 m one way at walking pace.
        for (let i = 1; i <= 40; i++) { s.stand(a0 + (4 / PINNED_M) * (i / 40), PINNED_M, foeM); w.frame(); faults.push(...framingFaults(s, kind).map((f) => `along, ${foeM} m: ${f}`)); }
        // Away from the edge toward the foe (it backs off as fast), 5 m.
        const a1 = a0 + 4 / PINNED_M;
        for (let i = 1; i <= 50; i++) { s.stand(a1, PINNED_M - 5 * (i / 50), foeM); w.frame(); }
        for (let i = 0; i < 120; i++) w.frame();
        if (w.most.step > EYE_STEP_MOST_M) faults.push(`${foeM} m: the eye jumped ${w.most.step.toFixed(2)} m`);
        if (w.most.turn > TURN_MOST_RAD) faults.push(`${foeM} m: the look turned ${((w.most.turn * 180) / Math.PI).toFixed(1)}° in a frame`);
        if (w.most.fov > 0.015) faults.push(`${foeM} m: the width changed ${w.most.fov.toFixed(3)} rad in a frame`);
        // Out in the open again, the eye is back behind you as ever.
        const tx = s.foe.x - s.me.x, tz = s.foe.z - s.me.z, ex = s.view.eye.x - s.me.x, ez = s.view.eye.z - s.me.z;
        if ((ex * tx + ez * tz) / Math.hypot(tx, tz) > -1) faults.push(`${foeM} m: in the open the eye isn't behind you`);
      }
      assert.deepEqual(faults.slice(0, 12), [], `${faults.length} faults`);
    });

    test(`pinned, strafing along the edge past ${what} standing 1.3 to 3 m off (circling it): on the frame every frame`, () => {
      const faults: string[] = [];
      for (const foeM of [1.3, 2, 3]) {
        for (const way of [1, -1]) {
          const s = arena(kind), a0 = 0.9;
          s.stand(a0, PINNED_M, foeM);
          const foe = { ...s.foe };
          for (let i = 0; i < 240; i++) s.frame();
          const w = watch(s);
          // Along the edge at walking pace for 2.5 s; the foe stands where it was, so it ends up off along the wall.
          // Toward the eye's side the eye must cross over you to your other side (wallEdge.ts besideEye): for a
          // moment (at most CROSSING_MOST frames in a row) you dip under the frame; the foe's body never leaves it.
          let run = 0, longest = 0;
          for (let i = 1; i <= 150; i++) {
            const a = a0 + way * ((WALK_MPS * FRAME_TIME * i) / PINNED_M);
            Object.assign(s.me, { x: Math.sin(a) * PINNED_M, z: Math.cos(a) * PINNED_M });
            Object.assign(s.foe, foe);
            w.frame();
            const now = framingFaults(s, kind);
            const crossing = (f: string) => f.startsWith("your sword hand") || f.startsWith("the foe's top");
            run = now.some(crossing) ? run + 1 : 0;
            longest = Math.max(longest, run);
            faults.push(...now.filter((f) => !crossing(f)).map((f) => `${foeM} m, way ${way}, frame ${i}: ${f}`));
          }
          if (longest > CROSSING_MOST) faults.push(`${foeM} m, way ${way}: you were off the frame ${longest} frames in a row`);
          if (w.most.step > EYE_STEP_MOST_M) faults.push(`${foeM} m, way ${way}: the eye jumped ${w.most.step.toFixed(2)} m`);
          if (w.most.turn > TURN_MOST_RAD) faults.push(`${foeM} m, way ${way}: the look turned ${((w.most.turn * 180) / Math.PI).toFixed(1)}° in a frame`);
        }
      }
      assert.deepEqual(faults.slice(0, 12), [], `${faults.length} faults`);
    });
  }
});
