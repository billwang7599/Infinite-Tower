import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { tileLooksOf } from "../../../src/visuals/regions/index.js";
import { SHORT_GRASS_TILES, TALL_GRASS_TILES } from "../../../src/visuals/regions/blades.js";
import { bladeSpots, edgeKeep } from "../../../src/visuals/overworld/blades.js";
import { LAND_COST } from "../../../src/visuals/overworld/landTier.js";
import { testMap } from "../../fixtures/map.js";

/** The chibi's own height on the overworld, tiles (scenery.ts' WALKER_VIEW). */
const WALKER_TILES = 1.3;

const LAWN = ["........", "........", "........", '..""""..', '..""""..', "........", "::::::::", "........"];

function spots(tier: keyof typeof LAND_COST, tiles = LAWN) {
  const map = testMap(tiles, "grass-field");
  return bladeSpots(map, map.bounds, tileLooksOf(map), LAND_COST[tier]);
}

describe("the pixel look's grass blades", () => {
  test("low draws none, as the game always was", () => {
    assert.equal(spots("low").size, 0);
  });

  test("short grass stays under a walker's ankles; tall grass stands well above it and is a different look", () => {
    const looks = [...spots("high").keys()];
    const short = looks.find((l) => !l.tall)!, tall = looks.find((l) => l.tall)!;
    assert.ok(short && tall);
    assert.ok(short.heightTiles === SHORT_GRASS_TILES && SHORT_GRASS_TILES < WALKER_TILES * 0.25);
    assert.ok(tall.heightTiles === TALL_GRASS_TILES && TALL_GRASS_TILES > short.heightTiles * 2.5);
    assert.notEqual(tall.root, short.root);
    assert.notEqual(tall.tip, short.tip);
  });

  test("no tuft is taller than its look, and the path grows none", () => {
    for (const [look, m] of spots("ultra")) {
      for (let k = 0; k < m.length; k += 16) {
        assert.ok(m[k + 5]! <= look.heightTiles + 1e-6);
        const z = m[k + 14]!;
        assert.ok(!(z >= -3 && z < -2), `a tuft on the path row at z ${z}`);
      }
    }
  });

  test("higher tiers grow more, and the same chunk always grows the same grass", () => {
    const count = (tier: keyof typeof LAND_COST) => [...spots(tier).values()].reduce((n, m) => n + m.length, 0);
    assert.ok(count("medium") < count("high") && count("high") < count("ultra"));
    const a = [...spots("high").values()][0]!, b = [...spots("high").values()][0]!;
    assert.deepEqual(a, b);
  });

  test("a lawn thins toward a side with no grass, and not toward its own", () => {
    const open = { w: true, e: true, s: true, n: true }, bare = { ...open, w: false };
    assert.equal(edgeKeep(0.02, 0.5, open), 1);
    assert.ok(edgeKeep(0.02, 0.5, bare) < 0.4);
    assert.equal(edgeKeep(0.5, 0.5, bare), 1);
  });
});
