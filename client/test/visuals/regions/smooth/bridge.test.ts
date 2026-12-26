import assert from "node:assert/strict";
import { test } from "node:test";
import type { WorldMap } from "@infinite-tower/shared";
import { SMOOTH_GROUND_SETS } from "../../../../src/visuals/regions/smooth/themes.js";
import { paintSmoothChunk } from "../../../../src/visuals/regions/smooth/paintChunk.js";

// A plank deck over the water between two paths, in the middle of a 16 x 8 chunk; its tiles are x 4..11, z 3..4.
const ROWS = ["~~~~~~~~~~~~~~~~", "~~~~~~~~~~~~~~~~", "~~~~~~~~~~~~~~~~", "::::========::::", "::::========::::",
  "~~~~~~~~~~~~~~~~", "~~~~~~~~~~~~~~~~", "~~~~~~~~~~~~~~~~"];
const AREA = { x: 0, z: 0, w: 16, h: 8 }, PX = 16;
const MAP = {
  bounds: AREA, tiles: ROWS, playerSpeed: 1, campfires: [], regions: [{ id: "a", name: "A", theme: "mere", area: AREA }],
} as unknown as WorldMap;

test("a plank deck is painted crisp: no riverbed or earth smears its boards", () => {
  const px = new Uint8ClampedArray(AREA.w * PX * AREA.h * PX * 4);
  const run = paintSmoothChunk(px, PX, MAP, AREA, "mere", false);
  while (!run.next().done);
  const planks = SMOOTH_GROUND_SETS.mere.bridge;
  const kindAt = (x: number, z: number) => (z < 3 || z > 4 ? "water" : x < 4 || x > 11 ? "path" : "bridge") as never;
  let smeared = 0, seen = 0;
  for (let row = 3 * PX; row < 5 * PX; row++) {
    for (let col = 4 * PX; col < 12 * PX; col++) {
      const x = (col + 0.5) / PX, z = AREA.h - (row + 0.5) / PX, o = (row * AREA.w * PX + col) * 4;
      const want = planks(x, -z, { tx: Math.floor(x), tz: Math.floor(z), kindAt, theme: "mere" });
      seen++;
      if (want.some((c, k) => Math.abs(c * 255 - px[o + k]!) > 24)) smeared++;
    }
  }
  assert.ok(smeared < seen * 0.005, `${smeared} of ${seen} points of the deck aren't its boards`);
});
