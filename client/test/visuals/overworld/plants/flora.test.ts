import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { isSolid, seededRandom, type Theme } from "@infinite-tower/shared";
import { growFlora } from "../../../../src/visuals/overworld/plants/flora.js";
import { FLORA, floraOf, PLANT_COST, type FloraKind } from "../../../../src/visuals/overworld/plants/kinds.js";
import type { PlantSpot } from "../../../../src/visuals/overworld/plants/planted.js";
import { TALL_GRASS_TILES } from "../../../../src/visuals/regions/blades.js";
import { tileLooksOf } from "../../../../src/visuals/regions/index.js";
import { testMap } from "../../../fixtures/map.js";

/** A place with a bit of all it can hold: open ground, trees and rocks standing alone and in a wood, a floor, a wall. */
const rand = seededRandom(4), KINDS = "......................TToo_;";
const TILES_OF_ALL = Array.from({ length: 60 }, () => Array.from({ length: 60 }, () => KINDS[Math.floor(rand() * KINDS.length)]).join(""));
const mapOf = (theme: Theme) => testMap(TILES_OF_ALL, theme);
function inPlaces(theme: Theme): [FloraKind, PlantSpot][] {
  const map = mapOf(theme);
  return [...growFlora(map, map.bounds, [], PLANT_COST.ultra.flora)].flatMap(([k, spots]) => spots.map((s): [FloraKind, PlantSpot] => [k, s]));
}

describe("what grows among the grass", () => {
  test("bushes stand only where nobody can walk, so what looks in the way is", () => {
    for (const theme of ["grass-field", "mistwood"] as const) {
      const bushes = inPlaces(theme).filter(([k]) => k === "bush" || k === "berryBush");
      assert.ok(bushes.length > 0, theme);
      for (const [, s] of bushes) assert.ok(isSolid(mapOf(theme), s.x, s.z), `a bush in the way at ${s.x}, ${s.z}`);
    }
  });

  test("where people walk, nothing stands as tall as half the tall grass", () => {
    for (const theme of ["grass-field", "mistwood", "quarry", "kingdom"] as const) {
      for (const [k, s] of inPlaces(theme)) {
        if (isSolid(mapOf(theme), s.x, s.z)) continue;
        assert.ok(s.high * floraOf(k).height < TALL_GRASS_TILES * 0.55, `${k} in ${theme}: ${(s.high * floraOf(k).height).toFixed(2)}`);
      }
    }
  });

  test("Highmere stays tidy: no bushes, ferns or long grass, its tall grass being the butcher's pen alone", () => {
    const kinds = new Set(inPlaces("kingdom").map(([k]) => k));
    assert.deepEqual([...kinds].sort(), ["clover", "flower0", "weed"]);
  });

  test("Mistwood is ferny and the quarry sparse, with no lawn", () => {
    const count = (t: Theme) => inPlaces(t).length;
    assert.ok(inPlaces("mistwood").filter(([k]) => k === "fern").length > inPlaces("grass-field").filter(([k]) => k === "fern").length * 3);
    assert.ok(count("quarry") < count("mistwood") * 0.75 && count("quarry") < count("grass-field") * 0.75);
    assert.equal(tileLooksOf(mapOf("quarry"))(0, 0).grass.growth, undefined);
  });

  test("every plant is a small, closed set of finite numbers rooted in the ground", () => {
    for (const kind of Object.keys(FLORA) as FloraKind[]) {
      const f = floraOf(kind), n = f.positions.length / 3;
      assert.ok(n > 0 && n < 1500, `${kind}: ${n} points`);
      assert.ok([...f.positions, ...f.normals, ...f.colors, ...f.bends].every(Number.isFinite), kind);
      assert.ok(f.indices.every((i) => i >= 0 && i < n), kind);
      const foot = Math.min(...f.positions.filter((_, i) => i % 3 === 1));
      assert.ok(foot > -0.2 && foot < 0.02, `${kind} starts at ${foot}`);
      assert.equal(f.bends.length, n * 4);
    }
  });
});
