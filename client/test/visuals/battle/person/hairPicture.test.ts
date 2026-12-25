import assert from "node:assert/strict";
import { test } from "node:test";
import { BASE, DEEP, LIGHT, SHADOW } from "../../../../src/gfx/look/pixels.js";
import { hairTone } from "../../../../src/visuals/battle/person/hairPicture.js";

test("a lock shines near the crown, is its own colour down the middle, and darkens at its edges and tips", () => {
  assert.equal(hairTone(0.5, 0.25), LIGHT);
  assert.equal(hairTone(0.5, 0.5), BASE);
  for (const u of [0.05, 0.95]) assert.deepEqual([hairTone(u, 0.1), hairTone(u, 0.5)], [BASE, SHADOW]);
  assert.equal(hairTone(0.5, 0.9), SHADOW);
  assert.equal(hairTone(0, 0.5), DEEP, "between the locks");
});
