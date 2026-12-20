import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { seededRandom } from "@infinite-tower/shared";
import { clearSpots, pickVariant } from "../../../src/visuals/models/place.js";

describe("placing props", () => {
  const keepOut = [{ x: 20, z: 0, radius: 3 }];
  const spots = clearSpots(seededRandom(3), {
    count: 60, near: 20, far: 40, spacing: 2.5, minScale: 0.8, maxScale: 1.2, keepOut,
  });

  test("props stay outside the fighting space and every kept-out spot", () => {
    for (const s of spots) {
      const r = Math.hypot(s.x, s.z);
      assert.ok(r >= 20 && r <= 40, `at ${r}`);
      for (const k of keepOut) assert.ok(Math.hypot(s.x - k.x, s.z - k.z) >= k.radius, "in a kept-out spot");
    }
  });

  test("no two props stand in each other", () => {
    for (let i = 0; i < spots.length; i++) {
      for (let j = i + 1; j < spots.length; j++) {
        assert.ok(Math.hypot(spots[i]!.x - spots[j]!.x, spots[i]!.z - spots[j]!.z) >= 2.5);
      }
    }
  });

  test("it places what fits, never looping for ever when the ring is full", () => {
    const crowded = clearSpots(seededRandom(1), {
      count: 500, near: 2, far: 4, spacing: 2, minScale: 1, maxScale: 1, keepOut: [],
    });
    assert.ok(crowded.length > 0 && crowded.length < 500);
  });

  test("the same seed places the same props", () => {
    const again = clearSpots(seededRandom(3), {
      count: 60, near: 20, far: 40, spacing: 2.5, minScale: 0.8, maxScale: 1.2, keepOut,
    });
    assert.deepEqual(again, spots);
  });

  test("variants come up by weight", () => {
    const rand = seededRandom(5), counts = { a: 0, b: 0 };
    for (let i = 0; i < 1000; i++) counts[pickVariant(rand, { a: 3, b: 1 })]++;
    assert.ok(counts.a > 650 && counts.a < 850, `${counts.a}`);
  });
});
