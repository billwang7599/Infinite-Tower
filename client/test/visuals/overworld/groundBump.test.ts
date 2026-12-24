import assert from "node:assert/strict";
import { test } from "node:test";
import { bumpUnder } from "../../../src/visuals/overworld/groundBump.js";
import { directLightAt } from "../../../src/visuals/sky/daylight.js";

const TILT = 0.1;
/** How far a small tilt toward or away from the light swings the direct light on the ground, as a share of flat's. */
const swing = (h: number) => (TILT * bumpUnder(h) * Math.sqrt(1 - h * h)) / h;

test("the ground's bumps swing its light no more at any hour than at noon", () => {
  const noon = swing(directLightAt(0.5).toLight.y);
  for (let f = 0; f < 1; f += 0.01) {
    const h = directLightAt(f).toLight.y;
    if (h > 0.01) assert.ok(swing(h) <= noon * 1.05, `at ${f.toFixed(2)}: ${swing(h).toFixed(3)} over noon's ${noon.toFixed(3)}`);
  }
});

// The sun is drawn lower at noon than it was, for longer shadows, so a little less than all.
test("the bumps keep nearly all their strength at noon, and never flip or grow", () => {
  assert.ok(bumpUnder(directLightAt(0.5).toLight.y) > 0.7);
  assert.equal(bumpUnder(-0.2), 0);
  assert.equal(bumpUnder(1), 1);
});
