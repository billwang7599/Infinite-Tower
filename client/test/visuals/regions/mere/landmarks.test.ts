import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { seededRandom, tileAt } from "@infinite-tower/shared";
import { getRegion, WORLD } from "../../../../../server/src/core/world/index.js";
import { belfryTower } from "../../../../src/visuals/regions/mere/built/belfry.js";
import { koboldTally } from "../../../../src/visuals/regions/mere/built/shore.js";
import { LONG_MERE_LANDMARKS } from "../../../../src/visuals/regions/mere/landmarks.js";
import type { Geo } from "../../../../src/visuals/overworld/solids/geo.js";

const { area } = getRegion("long-mere");
/** Where a shape's middle is between two heights. */
function middleAt(g: Geo, from: number, to: number): number {
  let sum = 0, n = 0;
  for (let k = 0; k < g.pos.length; k += 3) if (g.pos[k + 1]! >= from && g.pos[k + 1]! <= to) { sum += g.pos[k]!; n++; }
  return sum / n;
}

describe("the Long Mere's landmarks", () => {
  test("the belfry leans, and is far the tallest thing there", () => {
    const g = belfryTower(seededRandom(1));
    assert.ok(Math.abs(middleAt(g, 7, 9.5) - middleAt(g, 2, 3.5)) > 0.4);
    const heights = LONG_MERE_LANDMARKS.map((l) => l.heightTiles).sort((a, b) => b - a);
    assert.ok(heights[0]! > heights[1]! * 1.5);
  });

  test("the belfry, the drowned village and the boat with no rope stand in the lake itself", () => {
    const wet = LONG_MERE_LANDMARKS.filter(({ rect: r }) => {
      for (let x = r.x; x < r.x + r.w; x++) for (let z = r.z; z < r.z + r.h; z++) {
        if (tileAt(WORLD.layout, area.x + area.w / 2 + x + 0.5, area.z + area.h / 2 + z + 0.5) !== "water") return false;
      }
      return true;
    }).map((l) => l.shape);
    assert.ok(wet.includes(belfryTower));
    assert.ok(wet.length >= 6, `${wet.length} in the water`);
  });

  test("the Kobolds' stakes each carry one notch more than the last", () => {
    // The notches are dark bands; each adds the same six sides to the stake it's on.
    const g = koboldTally(seededRandom(1)), across = [0, 0, 0, 0, 0, 0, 0];
    for (let k = 0; k < g.pos.length; k += 3) across[Math.min(6, Math.max(0, Math.round(g.pos[k]! + 3)))]!++;
    for (let i = 1; i < 6; i++) assert.ok(across[i]! > across[i - 1]!, `stake ${i}`);
  });
});
