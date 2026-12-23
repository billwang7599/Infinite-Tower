import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  arena, BOAR, boarHead, FRAME_TIME, GIANT, giantArms, lost, mineLost, PINNED_M, RADIUS_M, stand,
} from "./foeParts.harness.js";

// Backed to the arena's edge, the locked foe's tells must stay on screen, not just its middle: a boar's head (out in
// front of its body along its facing, where its wind-ups show) and the Quarry Warden's arms (its Hammer and Sweep).
// Before, the edge view framed only the foe's middle line: on film the boar's body filled the side of the frame with
// its head off the edge or under its bar, and the Warden stood at the frame's edge with its far arm cut off. Measured
// then (foeParts.measure.ts): the boar's head lost up to 22 frames in a row strafing past it, 50 circling it; the
// Warden's far shoulder and hand lost standing 3 to 11 m off.

/** Strafing along the edge past a boar, its head may leave the frame at most this many frames in a row (0.15 s). */
const STRAFE_HEAD_MOST = 9;
/**
 * Circling a boar at the edge it may for longer (a quarter of a second), all of it with the boar turned partway away,
 * pressed in 1.3 to 2 m off, its snout just under the foe's bar at the frame's bottom.
 */
const CIRCLE_HEAD_MOST = 15;
/** Walking or running 4 m along the edge with the Warden 8 to 11 m off, its arms may leave this many frames in a row. */
const GIANT_STRAFE_MOST = 9;
/** Facing you, and mid-turn toward you either way (radians). */
const TURNS = [0, 0.7, -0.7];

describe("backed to the arena's edge, the locked foe's tells stay on screen", () => {
  test("strafing along the edge past a boar 1.3 to 3.5 m off, at walk, run and dash pace: its head on the frame", () => {
    const faults: string[] = [];
    for (const speed of [6, 9, 12]) {
      for (const foeM of [1.3, 2, 3, 3.5]) {
        for (const way of [1, -1]) {
          for (const turn of TURNS) {
            const s = arena(BOAR), a0 = 0.9;
            stand(s, a0, PINNED_M, foeM);
            s.face(turn);
            for (let i = 0; i < 240; i++) s.frame();
            const foe = { ...s.foe };
            let run = 0;
            for (let i = 1; i <= Math.round((150 * 6) / speed); i++) {
              const a = a0 + way * ((speed * FRAME_TIME * i) / PINNED_M);
              Object.assign(s.me, { x: Math.sin(a) * PINNED_M, z: Math.cos(a) * PINNED_M });
              Object.assign(s.foe, foe);
              s.face(turn);
              s.frame();
              const off = lost(s, boarHead(s));
              run = off.length > 0 ? run + 1 : 0;
              if (run > STRAFE_HEAD_MOST) faults.push(`${speed} m/s, ${foeM} m, way ${way}, turned ${turn}, frame ${i}: its ${off.join(", ")}`);
              for (const f of mineLost(s)) faults.push(`${speed} m/s, ${foeM} m, way ${way}, turned ${turn}, frame ${i}: your ${f}`);
            }
          }
        }
      }
    }
    assert.deepEqual(faults.slice(0, 10), [], `${faults.length} faults`);
  });

  test("circling a boar 1.3 to 3 m off at the edge, at walk, run and dash pace: its head on the frame", () => {
    const faults: string[] = [];
    for (const speed of [6, 9, 12]) {
      for (const outM of [RADIUS_M - 1.5, PINNED_M]) {
        for (const foeM of [1.3, 2, 3]) {
          for (const way of [1, -1]) {
            for (const turn of TURNS) {
              const s = arena(BOAR);
              stand(s, 0.9, outM, foeM);
              s.face(turn);
              for (let i = 0; i < 240; i++) s.frame();
              const foe = { ...s.foe };
              let ang = Math.atan2(s.me.x - foe.x, s.me.z - foe.z), run = 0;
              // Round it where it stands, a quarter turn and back.
              for (let i = 1; i <= 90; i++) {
                ang += (way * (i <= 45 ? 1 : -1) * speed * FRAME_TIME) / foeM;
                const at = { x: foe.x + Math.sin(ang) * foeM, z: foe.z + Math.cos(ang) * foeM }, r = Math.hypot(at.x, at.z);
                const k = r > PINNED_M ? PINNED_M / r : 1;
                Object.assign(s.me, { x: at.x * k, z: at.z * k });
                s.face(turn);
                s.frame();
                const off = lost(s, boarHead(s));
                run = off.length > 0 ? run + 1 : 0;
                if (run > CIRCLE_HEAD_MOST) faults.push(`${speed} m/s, ${outM} m out, ${foeM} m, way ${way}, turned ${turn}, frame ${i}: its ${off.join(", ")}`);
              }
            }
          }
        }
      }
    }
    assert.deepEqual(faults.slice(0, 10), [], `${faults.length} faults`);
  });

  test("pinned with the Warden 3 to 12 m off: its arms, hands and head and you all on the frame", () => {
    const faults: string[] = [];
    for (const foeM of [3, 4, 5, 6, 8, 10, 12]) {
      for (const a0 of [0.9, 2.5, -2]) {
        const s = arena(GIANT);
        stand(s, a0, PINNED_M, foeM);
        s.face();
        for (let i = 0; i < 300; i++) s.frame();
        for (const f of lost(s, giantArms(s))) faults.push(`${foeM} m, at ${a0}: its ${f}`);
        for (const f of mineLost(s)) faults.push(`${foeM} m, at ${a0}: your ${f}`);
      }
    }
    assert.deepEqual(faults, []);
  });

  test("walking and running 4 m along the edge with the Warden 8 to 11 m off: its arms stay on the frame", () => {
    const faults: string[] = [];
    for (const foeM of [8, 11]) {
      for (const speed of [6, 9]) {
        for (const way of [1, -1]) {
          const s = arena(GIANT), a0 = 0.9;
          stand(s, a0, PINNED_M, foeM);
          s.face();
          for (let i = 0; i < 300; i++) s.frame();
          const foe = { ...s.foe }, steps = Math.round((4 / speed) / FRAME_TIME);
          let run = 0;
          for (let i = 1; i <= steps + 60; i++) {
            const a = a0 + way * ((speed * FRAME_TIME * Math.min(i, steps)) / PINNED_M);
            Object.assign(s.me, { x: Math.sin(a) * PINNED_M, z: Math.cos(a) * PINNED_M });
            Object.assign(s.foe, foe);
            s.face();
            s.frame();
            const off = lost(s, giantArms(s));
            run = off.length > 0 ? run + 1 : 0;
            if (run > GIANT_STRAFE_MOST) faults.push(`${foeM} m, ${speed} m/s, way ${way}, frame ${i}: its ${off.join(", ")}`);
            for (const f of mineLost(s)) faults.push(`${foeM} m, ${speed} m/s, way ${way}, frame ${i}: your ${f}`);
          }
        }
      }
    }
    assert.deepEqual(faults.slice(0, 10), [], `${faults.length} faults`);
  });

  // Still open: 3 to 6 m off, strafing toward the side the eye stands on, the Warden drifts toward the eye along the
  // wall and its far arm and hand sit just past the frame's edge for up to about 1.5 s, until the eye swaps sides (a
  // sooner swap swings the eye, 4 m out, round over you for longer, looking steeply down).
  test.todo("walking 4 m along the edge toward the eye's side with the Warden 3 to 6 m off: its arms stay on the frame");
});
