import assert from "node:assert/strict";
import { test } from "node:test";
import { paintSmoothChunk } from "../../../../src/visuals/regions/smooth/paintChunk.js";
import { testMap } from "../../../fixtures/map.js";

// Blocks of earth (path tiles) 3 x 3 in a lawn, like a campfire's clearing, at several places so the border's
// wander averages out. Earth reads redder than it is green; grass the other way.
const ROWS = Array.from({ length: 24 }, (_, j) => Array.from({ length: 24 }, (_, i) =>
  (i % 8 >= 2 && i % 8 <= 4 && j % 8 >= 2 && j % 8 <= 4 ? ":" : ".")).join(""));
const PX = 16;

test("a clearing of earth has round corners: its tiles' very corners are lawn, the middles of its sides earth", () => {
  const map = testMap(ROWS, "grass-field"), chunk = map.bounds, W = chunk.w * PX;
  const px = new Uint8ClampedArray(W * chunk.h * PX * 4);
  const job = paintSmoothChunk(px, PX, map, chunk, "grass-field", false);
  while (!job.next().done);
  const earth = (x: number, z: number) => {
    const o = (Math.floor((chunk.z + chunk.h - z) * PX) * W + Math.floor((x - chunk.x) * PX)) * 4;
    return px[o]! > px[o + 1]!;
  };
  let corners = 0, sides = 0, n = 0;
  for (let bx = 0; bx < 3; bx++) {
    for (let bz = 0; bz < 3; bz++) {
      // The block's tiles x 2..4 of its 8 (from the chunk's west), rows 2..4 from its north.
      const x0 = chunk.x + bx * 8 + 2, x1 = x0 + 3, zTop = chunk.z + chunk.h - bz * 8 - 2, zBottom = zTop - 3;
      for (const [x, z] of [[x0 + 0.08, zTop - 0.08], [x1 - 0.08, zTop - 0.08], [x0 + 0.08, zBottom + 0.08], [x1 - 0.08, zBottom + 0.08]] as const) {
        if (earth(x, z)) corners++;
        n++;
      }
      for (const [x, z] of [[x0 + 1.5, zTop - 0.15], [x0 + 0.15, zTop - 1.5], [x1 - 0.15, zTop - 1.5], [x0 + 1.5, zBottom + 0.15]] as const) {
        if (earth(x, z)) sides++;
      }
    }
  }
  assert.ok(corners / n < 0.3, `corners still earth: ${corners} of ${n}`);
  assert.ok(sides / n > 0.6, `sides lost: ${sides} of ${n}`);
});
