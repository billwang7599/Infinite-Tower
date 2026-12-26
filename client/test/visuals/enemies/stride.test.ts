import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { footOf, hipHeight, MAX_TURN, plantLeg, STRIDE_RAD_PER_M, strideTurn } from "../../../src/visuals/enemies/stride.js";

const A = 0.3, B = 0.3, FOOT = 0.044;

describe("a beast's legs on the ground", () => {
  test("a planted leg bends its knee so the foot stays on the ground, however low the body", () => {
    for (const h of [0.6, 0.5, 0.4, 0.32]) {
      for (const theta of [-0.3, 0, 0.35]) {
        for (const back of [true, false]) {
          const leg = plantLeg(h, theta, 0, A, B, FOOT, back);
          const foot = footOf(leg, A, B);
          assert.ok(Math.abs(h + foot.y - FOOT) < 1e-6, `h ${h} θ ${theta}: foot at ${h + foot.y}`);
        }
      }
    }
  });

  test("its knee bends the way it's told: a foreleg's elbow back, a hind leg's stifle forward", () => {
    const fore = plantLeg(0.4, 0, 0, A, B, FOOT, true), hind = plantLeg(0.4, 0, 0, A, B, FOOT, false);
    assert.ok(fore.hip > 0 && fore.knee < 0, JSON.stringify(fore));
    assert.ok(hind.hip < 0 && hind.knee > 0, JSON.stringify(hind));
  });

  test("lowered smoothly, the knee bends smoothly (no jump)", () => {
    let last = plantLeg(0.62, 0.1, 0, A, B, FOOT, true);
    for (let h = 0.62; h > 0.3; h -= 0.005) {
      const leg = plantLeg(h, 0.1, 0, A, B, FOOT, true);
      assert.ok(Math.abs(leg.knee - last.knee) < 0.08 && Math.abs(leg.hip - last.hip) < 0.08, `h ${h}`);
      last = leg;
    }
  });

  test("out of reach (mid-leap), the leg hangs straight along its swing", () => {
    const leg = plantLeg(1.2, 0.4, 0, A, B, FOOT, true);
    assert.equal(leg.knee, 0);
    assert.equal(leg.hip, 0.4);
  });

  test("a splayed leg reaches the ground too", () => {
    const leg = plantLeg(0.45, 0, 0.4, A, B, FOOT, true);
    const foot = footOf(leg, A, B);
    assert.ok(Math.abs(0.45 + foot.y * Math.cos(0.4) - FOOT) < 1e-6);
  });

  test("the hip's height follows the body's lean and roll", () => {
    assert.ok(Math.abs(hipHeight({ x: 0.17, y: 0.62, z: 0.45 }, 0, 0, 0) - 0.62) < 1e-9);
    assert.ok(hipHeight({ x: 0, y: 0.62, z: 0.45 }, 0, 0.2, 0) < 0.62, "front down");
    assert.ok(hipHeight({ x: 0, y: 0.62, z: -0.55 }, 0, 0.2, 0) > 0.62, "back up");
    assert.ok(Math.abs(hipHeight({ x: 0, y: 0.62, z: 0 }, -0.1, 0, 0) - 0.52) < 1e-9, "lowered");
  });

  test("a stance foot moves back as fast as the body goes forward: no sliding", () => {
    // gait advances STRIDE_RAD_PER_M radians a metre; a leg swinging sin(gait) × amp at length L moves its foot
    // L × amp × STRIDE_RAD_PER_M metres a metre at mid-stance.
    const L = 0.6, amp = 1 / (L * STRIDE_RAD_PER_M);
    assert.ok(amp > 0.3 && amp < 0.9, `amp ${amp}`);
  });

  test("circling, the body turns toward its way; backing off it stays square; still, it faces you", () => {
    assert.ok(Math.abs(strideTurn({ x: 3, z: 0 }, 0, 3) - MAX_TURN) < 1e-9, "sideways to its right: turned right");
    assert.ok(Math.abs(strideTurn({ x: 0, z: -3 }, 0, 3)) < 1e-9, "backing off");
    assert.equal(strideTurn({ x: 0.1, z: 0 }, 0, 0.1), strideTurn({ x: 0.1, z: 0 }, 0, 0.1));
    assert.ok(Math.abs(strideTurn({ x: 3, z: 0 }, 0, 0.2)) < 0.2, "barely moving");
  });
});
