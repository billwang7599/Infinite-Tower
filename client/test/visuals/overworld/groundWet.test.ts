import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { GROUND_LOOKS } from "../../../src/visuals/overworld/groundMaterial.js";
import { wetCorners } from "../../../src/visuals/overworld/groundWet.js";

// The Grass Field west of x = 0, Mistwood east of it.
const map = {
  regions: [
    { id: "gf", name: "Grass Field", theme: "grass-field" as const, area: { x: -64, z: -32, w: 64, h: 64 } },
    { id: "mw", name: "Mistwood", theme: "mistwood" as const, area: { x: 0, z: -32, w: 64, h: 64 } },
  ],
};
const WET = GROUND_LOOKS.mistwood.wet;

describe("damp ground across a border", () => {
  test("deep in a place, a chunk is as damp as its place all over", () => {
    assert.deepEqual(wetCorners(map, { x: 32, z: 0, w: 16, h: 16 }), [WET, WET, WET, WET]);
    assert.deepEqual(wetCorners(map, { x: -48, z: 0, w: 16, h: 16 }), [0, 0, 0, 0]);
  });

  test("two chunks either side of the border agree where they meet, so the damp never ends in a line", () => {
    const west = wetCorners(map, { x: -16, z: 0, w: 16, h: 16 }), east = wetCorners(map, { x: 0, z: 0, w: 16, h: 16 });
    // [north-west, north-east, south-west, south-east]: the west chunk's east side is the east chunk's west side.
    assert.equal(west[1], east[0]);
    assert.equal(west[3], east[2]);
    assert.ok(east[0] > 0 && east[0] < WET, `${east[0]}`);
  });
});
