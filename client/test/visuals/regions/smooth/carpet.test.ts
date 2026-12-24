import assert from "node:assert/strict";
import { test } from "node:test";
import { SMOOTH_GROUNDS, type GroundSpot } from "../../../../src/visuals/regions/smooth/grounds.js";

// A carpet three tiles wide; the middle tile is all carpet, its edge tiles meet marble.
const at = (tx: number): GroundSpot => ({
  tx, tz: 0, theme: "kingdom", kindAt: (x) => (x >= 0 && x <= 2 ? "carpet" : "marble"),
});
const reds = (r: number, g: number) => r > g * 1.6;

test("a smooth carpet is red in its body, with a gold band only near its edge", () => {
  const [r, g] = SMOOTH_GROUNDS.carpet(1.5, 0.5, at(1));
  assert.ok(reds(r, g), `the middle reads red, got ${[r, g].map((c) => c.toFixed(2))}`);
  const [er, eg] = SMOOTH_GROUNDS.carpet(0.16, 0.5, at(0));
  assert.ok(!reds(er, eg), "the band near the edge reads gold");
  const [ir, ig] = SMOOTH_GROUNDS.carpet(0.6, 0.5, at(0));
  assert.ok(reds(ir, ig), "inside the band an edge tile is red again");
});
