import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { regionAt } from "@infinite-tower/shared";
import { bareKeep, driftAt } from "../../../../src/visuals/overworld/drifts.js";
import { MEADOW_STAND } from "../../../../src/visuals/overworld/plants/grassForm.js";
import { lawnOf, PLANT_COST, standOf } from "../../../../src/visuals/overworld/plants/kinds.js";
import { growGrass, landColour, type Growth } from "../../../../src/visuals/overworld/plants/lawn.js";
import type { PlantSpot } from "../../../../src/visuals/overworld/plants/planted.js";
import { tileLooksOf } from "../../../../src/visuals/regions/index.js";
import { testMap } from "../../../fixtures/map.js";

type Tier = keyof typeof PLANT_COST;
/** The chibi's own height on the overworld, tiles (scenery.ts' WALKER_VIEW). */
const WALKER_TILES = 1.3;
const LAWN = ["........", "........", "........", '..""""..', '..""""..', "........", "::::::::", "........"];

function grow(tier: Tier, tiles = LAWN): Growth {
  const map = testMap(tiles, "grass-field"), gen = growGrass(map, map.bounds, tileLooksOf(map), PLANT_COST[tier]);
  for (;;) { const s = gen.next(); if (s.done) return s.value; }
}
const lawnSpots = (g: Growth): PlantSpot[] => [...g.lawn, ...g.close.flatMap((c) => c.spots)];
const standSpots = (g: Growth): PlantSpot[] => [...g.stands.values()].flat();

describe("the smooth look's grass", () => {
  test("every tier grows a lawn and the tall grass, each more than the last: on Low too, or it'd hide where monsters are", () => {
    const count = (t: Tier) => [lawnSpots(grow(t)).length, standSpots(grow(t)).length] as const;
    let last = [0, 0] as readonly [number, number];
    for (const t of ["low", "medium", "high", "ultra"] as const) {
      const now = count(t);
      assert.ok(now[0] > last[0] && now[1] > last[1], `${t}: ${now} after ${last}`);
      last = now;
    }
  });

  test("a lawn stays under a walker's ankles; tall grass stands well over it, in colours of its own", () => {
    for (const t of ["low", "ultra"] as const) {
      const g = grow(t), cost = PLANT_COST[t];
      const low = Math.max(...lawnSpots(g).map((s) => s.high * lawnOf(cost.lawn.shape).height));
      const tall = standSpots(g).map((s) => s.high * standOf("meadow", cost.stand.segments).height).sort((a, b) => a - b);
      assert.ok(low < WALKER_TILES * 0.25, `lawn ${low}`);
      assert.ok(tall[Math.floor(tall.length / 2)]! > low * 2, `tall ${tall[Math.floor(tall.length / 2)]} over ${low}`);
    }
    const lum = (c: readonly number[]) => 0.3 * c[0]! + 0.6 * c[1]! + 0.1 * c[2]!;
    assert.ok(lum(MEADOW_STAND.headColour) > lum(landColour("grass-field", 3, 3)) * 2);
  });

  test("tall grass never leaves its own tiles, and is shorter and thinner at its edge", () => {
    const tiles = Array.from({ length: 10 }, (_, i) => (i >= 2 && i <= 7 ? '..""""""..' : ".........."));
    let edgeH = 0, edgeN = 0, midH = 0, midN = 0;
    for (const s of standSpots(grow("ultra", tiles))) {
      assert.ok(s.x >= -3 && s.x < 3 && s.z >= -3 && s.z < 3, `tall grass outside its stand at ${s.x}, ${s.z}`);
      const inside = Math.min(s.x + 3, 3 - s.x, s.z + 3, 3 - s.z);
      if (inside < 0.3) { edgeH += s.high; edgeN++; } else if (inside > 1.2) { midH += s.high; midN++; }
    }
    assert.ok(edgeH / edgeN < (midH / midN) * 0.85);
    assert.ok(edgeN / (36 - 5.4 * 5.4) < (midN / (3.6 * 3.6)) * 0.8);
  });

  test("a lawn thins toward a path and leaves its middle bare", () => {
    const rows = (path: boolean) => {
      const tiles = Array.from({ length: 13 }, (_, i) => (path && i >= 5 && i <= 7 ? ":".repeat(40) : ".".repeat(40)));
      const out = new Map<number, number>();
      for (const s of lawnSpots(grow("ultra", tiles))) out.set(Math.floor(s.z), (out.get(Math.floor(s.z)) ?? 0) + 1);
      return out;
    };
    const whole = rows(false), cut = rows(true), zs = [...whole.keys()].sort((a, b) => a - b), mid = zs[6]!;
    const share = (d: number) => ((cut.get(mid + d) ?? 0) + (cut.get(mid - d) ?? 0)) / (whole.get(mid + d)! + whole.get(mid - d)!);
    assert.equal(share(0), 0, "the path's middle");
    assert.ok(share(1) < 0.25, `the path's edge ${share(1).toFixed(2)}`);
    assert.ok(share(2) < 0.85, `beside it ${share(2).toFixed(2)}`);
    assert.ok(share(4) > 0.97, `further off ${share(4).toFixed(2)}`);
    assert.ok(bareKeep(0) < 0.5 && bareKeep(1) === 1);
  });

  test("the same chunk always grows the same grass, each wearing the ground it stands on", () => {
    const a = grow("high"), b = grow("high");
    assert.deepEqual(a, b);
    const map = testMap(LAWN, "grass-field");
    for (const s of a.lawn.slice(0, 50)) assert.deepEqual(s.land, landColour(regionAt(map, s.x, s.z).theme, s.x, s.z));
  });

  test("it grows in drifts that reach both ends", () => {
    let lo = 1, hi = 0;
    for (let x = 0; x < 80; x += 0.7) for (let z = 0; z < 80; z += 0.9) { const d = driftAt(x, z); lo = Math.min(lo, d); hi = Math.max(hi, d); }
    assert.ok(lo < 0.05 && hi > 0.95, `${lo}..${hi}`);
  });
});
