import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { tileLooksOf } from "../../../src/visuals/regions/index.js";
import { SHORT_GRASS_TILES, TALL_GRASS_TILES } from "../../../src/visuals/regions/blades.js";
import { bladeSpots, edgeKeep } from "../../../src/visuals/overworld/blades.js";
import { LAND_COST } from "../../../src/visuals/overworld/landTier.js";
import { bareKeep, driftAt } from "../../../src/visuals/overworld/drifts.js";
import { testMap } from "../../fixtures/map.js";

/** The chibi's own height on the overworld, tiles (scenery.ts' WALKER_VIEW). */
const WALKER_TILES = 1.3;

const LAWN = ["........", "........", "........", '..""""..', '..""""..', "........", "::::::::", "........"];

function spots(tier: keyof typeof LAND_COST, tiles = LAWN) {
  const map = testMap(tiles, "grass-field");
  return bladeSpots(map, map.bounds, tileLooksOf(map), LAND_COST[tier]);
}

describe("grass blades", () => {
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

  test("the smooth lawn grows in drifts: some places far thicker than others, about as many tufts in all", () => {
    let sum = 0, lo = Infinity, hi = 0, n = 0;
    for (let x = 0; x < 80; x += 0.7) for (let z = 0; z < 80; z += 0.9) {
      const d = driftAt(x, z); sum += d; lo = Math.min(lo, d); hi = Math.max(hi, d); n++;
    }
    assert.ok(Math.abs(sum / n - 1) < 0.15, `mean ${(sum / n).toFixed(2)}`);
    assert.ok(lo < 0.4 && hi > 1.6, `${lo.toFixed(2)}..${hi.toFixed(2)}`);
  });

  test("the smooth lawn thins out over a tile or so toward a path", () => {
    const rows = (pathRow: number) => {
      const tiles = Array.from({ length: 12 }, (_, i) => (i === pathRow ? "::::::::::::" : "............"));
      const map = testMap(tiles, "grass-field");
      const short = [...bladeSpots(map, map.bounds, tileLooksOf(map), LAND_COST.ultra)].find(([l]) => !l.tall)!;
      const out = new Map<number, number>();
      for (let k = 0; k < short[1].length; k += 16) {
        const z = Math.floor(short[1][k + 14]!);
        out.set(z, (out.get(z) ?? 0) + 1);
      }
      return out;
    };
    // The same lawn with and without a path across it: the drifts are the same, so only the path thins it.
    const lawn = rows(-1), cut = rows(6);
    const pathZ = [...lawn.keys()].find((z) => !cut.has(z))!;
    const share = (dz: number) => ((cut.get(pathZ + dz) ?? 0) + (cut.get(pathZ - dz) ?? 0)) / ((lawn.get(pathZ + dz) ?? 0) + (lawn.get(pathZ - dz) ?? 0));
    assert.ok(share(1) < 0.6, `beside the path ${share(1).toFixed(2)}`);
    assert.ok(share(3) > 0.95, `further off ${share(3).toFixed(2)}`);
    assert.ok(bareKeep(0) < 0.1 && bareKeep(2) === 1);
  });

  test("a stand of tall grass grows out of the lawn: shorter and thinner at its edge, never past its own tiles", () => {
    const tiles = Array.from({ length: 10 }, (_, i) => (i >= 2 && i <= 7 ? '..""""""..' : ".........."));
    const map = testMap(tiles, "grass-field");
    const [, tall] = [...bladeSpots(map, map.bounds, tileLooksOf(map), LAND_COST.ultra)].find(([l]) => l.tall)!;
    let edgeH = 0, edgeN = 0, midH = 0, midN = 0;
    for (let k = 0; k < tall.length; k += 16) {
      const x = tall[k + 12]!, z = tall[k + 14]!, h = tall[k + 5]!;
      assert.ok(x >= -3 && x < 3 && z >= -3 && z < 3, `a tall tuft outside its stand at ${x}, ${z}`);
      const inside = Math.min(x + 3, 3 - x, z + 3, 3 - z);
      if (inside < 0.3) { edgeH += h; edgeN++; } else if (inside > 1.2) { midH += h; midN++; }
    }
    assert.ok(edgeH / edgeN < (midH / midN) * 0.8, `edge ${(edgeH / edgeN).toFixed(2)} middle ${(midH / midN).toFixed(2)}`);
    // Tufts a tile: the outer 0.3 of the 6 x 6 stand against its middle 3.6 x 3.6.
    const edgeDensity = edgeN / (36 - 5.4 * 5.4), midDensity = midN / (3.6 * 3.6);
    assert.ok(edgeDensity < midDensity * 0.8, `edge ${edgeDensity.toFixed(1)}, middle ${midDensity.toFixed(1)} a tile`);
  });

  test("a lawn thins toward a side with no grass, and not toward its own", () => {
    const open = { w: true, e: true, s: true, n: true }, bare = { ...open, w: false };
    assert.equal(edgeKeep(0.02, 0.5, open), 1);
    assert.ok(edgeKeep(0.02, 0.5, bare) < 0.4);
    assert.equal(edgeKeep(0.5, 0.5, bare), 1);
  });
});
