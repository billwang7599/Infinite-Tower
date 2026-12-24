import assert from "node:assert/strict";
import { test } from "node:test";
import { SMOOTH_GROUNDS } from "../../../../src/visuals/regions/smooth/grounds.js";
import { paintSmoothChunk } from "../../../../src/visuals/regions/smooth/paintChunk.js";
import { testMap } from "../../../fixtures/map.js";

// A 3 x 3 pad in a lawn, in the middle of an 8 x 8 chunk (x -4..4, z -4..4; the pad's tiles x -2..1, z -1..2).
const ROWS = ["........", "........", "..@@@...", "..@@@...", "..@@@...", "........", "........", "........"];
const PX = 16;

function painted() {
  const map = testMap(ROWS, "grass-field"), chunk = map.bounds;
  const px = new Uint8ClampedArray(chunk.w * PX * chunk.h * PX * 4);
  const job = paintSmoothChunk(px, PX, map, chunk, "grass-field", false);
  while (!job.next().done);
  // The colour at world point (x, z), and the pad painter's own there.
  const at = (x: number, z: number) => {
    const i = Math.floor((x - chunk.x) * PX), j = Math.floor((chunk.z + chunk.h - z) * PX), o = (j * chunk.w * PX + i) * 4;
    return [px[o]!, px[o + 1]!, px[o + 2]!];
  };
  const kindAt = (x: number, z: number) => (x >= -2 && x <= 0 && z >= -1 && z <= 1 ? "pad" : "grass") as never;
  const own = (x: number, z: number) => {
    const wx = (Math.floor(x * PX) + 0.5) / PX, wz = (Math.ceil(z * PX) - 0.5) / PX;
    return SMOOTH_GROUNDS.pad(wx, -wz, { tx: Math.floor(wx), tz: Math.floor(wz), kindAt, theme: "grass-field" }).map((c) => Math.floor(c * 255));
  };
  return { at, own };
}

test("the pad is painted crisp: its edge tiles exactly as its painter draws them, no grass blurred in", () => {
  const { at, own } = painted();
  for (const [x, z] of [[-1.97, 0.3], [-1.5, 1.95], [0.97, -0.5], [-0.4, -0.97], [-1.6, 1.6]] as const) {
    const got = at(x, z), want = own(x, z);
    for (let k = 0; k < 3; k++) assert.ok(Math.abs(got[k]! - want[k]!) <= 1, `at ${x}, ${z}: ${got} not ${want}`);
  }
});

test("the lawn beside the pad takes none of the pad's stone", () => {
  const { at } = painted();
  for (const [x, z] of [[-2.03, 0.3], [1.03, -0.5], [-1, 2.03], [-0.5, -1.03]] as const) {
    const [r = 0, g = 0, b = 0] = at(x, z);
    assert.ok(g > r * 1.15 && g > b * 1.15, `grey at ${x}, ${z}: ${[r, g, b]}`);
  }
});
