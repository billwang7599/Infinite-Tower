import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { Body, Enemy, Fighter, World, type EnemyData, type Entity, type Vec3 } from "@infinite-tower/shared";
import type { Fight } from "@infinite-tower/shared/fight";
import { LocalPlayer } from "../../../src/modes/components.js";
import { Blend, type BattleContext } from "../../../src/modes/battle/context.js";
import { arenaCamera, CAMERA_VIEWS, type ArenaView } from "../../../src/modes/battle/camera.js";

// Strafing, running and dashing round a locked foe anywhere in the ring (the middle, halfway out, along the edge),
// small or big: your head and both shoulders (at least head and chest) stay on the frame every frame. Backed to the
// edge the close view's eye steps out beside you and swaps sides as the foe goes past; it used to cut across over your
// head and drop you off the bottom of the frame for about a third of a second.

const FRAME_TIME = 1 / 60;
const RADIUS_M = 16;
const ME = { center: 0.7, height: 1.4 };
const FOES = {
  kobold: { center: 0.5, height: 1.3, radius: 0.5 },
  boar: { center: 0.85, height: 1.0, radius: 0.85 },
  giant: { center: 2.8, height: 5.6, radius: 1.6 },
} as const;
type Foe = (typeof FOES)[keyof typeof FOES];
/** Walking, the burst's run and a dash (shared PLAYER.moveSpeed, BURST.run, PLAYER.dodge). */
const SPEEDS_MPS = [6, 9, 12];
const EDGE = 0.97;

function arena(kind: Foe) {
  const world = new World();
  const add = (center: number, height: number, radius: number, side: number): Entity => {
    const e = world.spawn();
    world.add(e, Body, { pos: { x: 0, y: center, z: 0 }, vel: { x: 0, y: 0, z: 0 }, centerHeight: center, collider: 0 });
    world.add(e, Fighter, { team: side > 0 ? "player" : "enemy", side, radius, heightM: height } as never);
    return e;
  };
  const self = add(ME.center, ME.height, 0.35, 1);
  world.add(self, LocalPlayer, true);
  const lock = add(kind.center, kind.height, kind.radius, -1);
  world.add(lock, Enemy, {} as EnemyData);
  const close = CAMERA_VIEWS.close;
  const view: ArenaView = { yaw: 0, pitch: close.lockPitchRad, fovRad: close.fovRad, eye: { x: 0, y: 0, z: 0 }, at: { x: 0, y: 0, z: 0 } };
  const ctx = {
    view, lock, freeCamera: null, blend: new Blend(), actions: { lookDelta: () => ({ dx: 0, dy: 0 }) },
    polled: { held: new Set(), pressed: [], flicks: [], move: { x: 0, z: 0 }, turn: 0, look: 0, dragging: false, zoom: 0 },
    settings: { camera: { get: () => ({ sensitivity: 1 }) } },
  };
  const fight = { world, arena: { radius: RADIUS_M } } as unknown as Fight;
  const camera = arenaCamera(ctx as unknown as BattleContext, close);
  return { view, me: world.require(self, Body).pos, foe: world.require(lock, Body).pos, frame: () => camera(fight, FRAME_TIME) };
}

/** Where a point lands on a 16:9 frame (±1 the edges), or null behind the eye. */
function onFrame(view: ArenaView, p: Vec3): { across: number; up: number } | null {
  const f = { x: view.at.x - view.eye.x, y: view.at.y - view.eye.y, z: view.at.z - view.eye.z };
  const fl = Math.hypot(f.x, f.y, f.z), fw = { x: f.x / fl, y: f.y / fl, z: f.z / fl };
  const rl = Math.hypot(fw.z, fw.x), right = { x: fw.z / rl, y: 0, z: -fw.x / rl };
  const up = { x: right.z * fw.y, y: right.x * fw.z - right.z * fw.x, z: -right.x * fw.y };
  const d = { x: p.x - view.eye.x, y: p.y - view.eye.y, z: p.z - view.eye.z };
  const depth = d.x * fw.x + d.y * fw.y + d.z * fw.z, t = Math.tan(view.fovRad / 2);
  if (depth <= 1e-6) return null;
  return { across: (d.x * right.x + d.y * right.y + d.z * right.z) / depth / ((t * 16) / 9), up: (d.x * up.x + d.y * up.y + d.z * up.z) / depth / t };
}

/** Your head and both shoulders, facing the foe. */
function myParts(me: Vec3, foe: Vec3): Record<string, Vec3> {
  const tx = foe.x - me.x, tz = foe.z - me.z, n = Math.hypot(tx, tz) || 1, rx = tz / n, rz = -tx / n, feet = me.y - ME.center;
  return {
    head: { x: me.x, y: feet + 1.3, z: me.z },
    "left shoulder": { x: me.x - rx * 0.2, y: feet + 1.1, z: me.z - rz * 0.2 },
    "right shoulder": { x: me.x + rx * 0.2, y: feet + 1.1, z: me.z + rz * 0.2 },
  };
}

function offFrame(s: ReturnType<typeof arena>): string[] {
  const out: string[] = [];
  for (const [name, p] of Object.entries(myParts(s.me, s.foe))) {
    const f = onFrame(s.view, p);
    if (!f || Math.abs(f.across) > EDGE || Math.abs(f.up) > EDGE) out.push(`${name} ${f ? `(${f.across.toFixed(2)}, ${f.up.toFixed(2)})` : "behind"}`);
  }
  return out;
}

/** You `outM` from the middle at angle `a`, the foe `foeM` off toward the middle. */
function stand(s: ReturnType<typeof arena>, a: number, outM: number, foeM: number): void {
  Object.assign(s.me, { x: Math.sin(a) * outM, z: Math.cos(a) * outM });
  const inward = outM > 0.01 ? a + Math.PI : a;
  Object.assign(s.foe, { x: s.me.x + Math.sin(inward) * foeM, z: s.me.z + Math.cos(inward) * foeM });
}

/** Out from the middle: the middle, halfway, near the edge, pinned to it. */
const RINGS_M = [0, 8, RADIUS_M - 1.5, RADIUS_M - 0.36];

describe("strafing, running and dashing round a locked foe: you stay on the frame", () => {
  for (const [name, kind] of Object.entries(FOES)) {
    const reaches = name === "giant" ? [3, 5] : [1.3, 2, 3];
    test(`${name}: circling it at walk, run and dash pace, anywhere in the ring, both ways`, () => {
      const faults: string[] = [];
      for (const outM of RINGS_M) {
        for (const foeM of reaches) {
          for (const speed of SPEEDS_MPS) {
            for (const way of [1, -1]) {
              const s = arena(kind), a0 = 0.9;
              stand(s, a0, outM, foeM);
              for (let i = 0; i < 240; i++) s.frame();
              const foe = { ...s.foe };
              // Round the foe where it stands, a quarter turn and back, at this pace.
              let ang = Math.atan2(s.me.x - foe.x, s.me.z - foe.z);
              for (let i = 1; i <= 90; i++) {
                ang += (way * (i <= 45 ? 1 : -1) * speed * FRAME_TIME) / foeM;
                const at = { x: foe.x + Math.sin(ang) * foeM, z: foe.z + Math.cos(ang) * foeM }, r = Math.hypot(at.x, at.z);
                const k = r > RADIUS_M - 0.36 ? (RADIUS_M - 0.36) / r : 1;
                Object.assign(s.me, { x: at.x * k, z: at.z * k });
                s.frame();
                if (process.env.TRACE && `${outM} m out, ${foeM} m off, ${speed} m/s, way ${way}` === process.env.TRACE && i > Number(process.env.FROM ?? 60)) {
                  const e = s.view.eye, h = onFrame(s.view, myParts(s.me, s.foe).head);
                  const lx = s.view.at.x - e.x, ly = s.view.at.y - e.y, lz = s.view.at.z - e.z, ll = Math.hypot(lx, ly, lz);
                  console.log(i, "eye", (e.x - s.me.x).toFixed(2), e.y.toFixed(2), (e.z - s.me.z).toFixed(2), "foe", (s.foe.x - s.me.x).toFixed(2), (s.foe.z - s.me.z).toFixed(2), "look", (lx / ll).toFixed(2), (ly / ll).toFixed(2), (lz / ll).toFixed(2), "head", h?.across.toFixed(2), h?.up.toFixed(2), "fov", (s.view.fovRad * 57.3).toFixed(0));
                }
                for (const f of offFrame(s)) faults.push(`${outM} m out, ${foeM} m off, ${speed} m/s, way ${way}, frame ${i}: your ${f}`);
              }
            }
          }
        }
      }
      if (process.env.DUMP) console.log(faults.map((f) => f.replace(/, frame.*/, "")).filter((v, i, a) => a.indexOf(v) === i).join("\n"));
      assert.deepEqual(faults.filter((f) => !process.env.ONLY || f.startsWith(process.env.ONLY)).slice(0, 30), [], `${faults.length} faults`);
    });

    test(`${name}: strafing along the edge past it standing still, walk, run and dash pace`, () => {
      const faults: string[] = [];
      for (const foeM of reaches) {
        for (const speed of SPEEDS_MPS) {
          for (const way of [1, -1]) {
            const s = arena(kind), a0 = 0.9, pinned = RADIUS_M - 0.36;
            stand(s, a0, pinned, foeM);
            for (let i = 0; i < 240; i++) s.frame();
            const foe = { ...s.foe };
            for (let i = 1; i <= 120; i++) {
              const a = a0 + way * ((speed * FRAME_TIME * i) / pinned);
              Object.assign(s.me, { x: Math.sin(a) * pinned, z: Math.cos(a) * pinned });
              Object.assign(s.foe, foe);
              s.frame();
              for (const f of offFrame(s)) faults.push(`${foeM} m off, ${speed} m/s, way ${way}, frame ${i}: your ${f}`);
            }
          }
        }
      }
      if (process.env.DUMP) console.log(faults.map((f) => f.replace(/, frame.*/, "")).filter((v, i, a) => a.indexOf(v) === i).join("\n"));
      assert.deepEqual(faults.filter((f) => !process.env.ONLY || f.startsWith(process.env.ONLY)).slice(0, 30), [], `${faults.length} faults`);
    });
  }
});
