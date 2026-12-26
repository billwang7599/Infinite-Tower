import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { QUALITY_TIERS } from "../../../../src/visuals/quality.js";
import { airAt, AIR_KINDS, blendAir } from "../../../../src/visuals/overworld/ambient/air.js";
import { firePool, lampOn, townGlow } from "../../../../src/visuals/overworld/ambient/daylight.js";
import { EMITTER_Y, emittersOf, nearestInto } from "../../../../src/visuals/overworld/ambient/emitters.js";
import { kickAt } from "../../../../src/visuals/overworld/ambient/feet.js";
import { AMBIENT, isOff } from "../../../../src/visuals/overworld/ambient/tiers.js";
import { chunkScenery } from "../../../../src/visuals/overworld/scenery.js";
import { testMap } from "../../../fixtures/map.js";

describe("ambient effects by tier", () => {
  test("low makes nothing: today's game", () => {
    assert.ok(isOff(AMBIENT.low));
  });

  test("medium has the fires and lamps but no air life or footstep dust; high and ultra have it all", () => {
    assert.ok(AMBIENT.medium.fires && AMBIENT.medium.airMotes === 0 && AMBIENT.medium.footMotes === 0);
    for (const t of ["high", "ultra"] as const) {
      assert.ok(AMBIENT[t].fires && AMBIENT[t].airMotes > 0 && AMBIENT[t].footMotes > 0 && AMBIENT[t].pad);
    }
  });

  test("a dearer tier never draws fewer particles", () => {
    const keys = ["embersPerFire", "smokePerFire", "nearestEmitters", "airMotes", "footMotes"] as const;
    for (let i = 1; i < QUALITY_TIERS.length; i++) {
      const lo = AMBIENT[QUALITY_TIERS[i - 1]!], hi = AMBIENT[QUALITY_TIERS[i]!];
      for (const k of keys) assert.ok(hi[k] >= lo[k], `${QUALITY_TIERS[i]} ${k}`);
    }
  });
});

describe("warm lights by the hour", () => {
  test("lamps are dark by day and fully lit at night, rising steadily between", () => {
    assert.equal(lampOn(0), 0);
    assert.equal(lampOn(1), 1);
    let last = -1;
    for (let n = 0; n <= 1; n += 0.05) {
      assert.ok(lampOn(n) >= last);
      last = lampOn(n);
    }
  });

  test("lamps come on with the sunset glow, before night: off at noon, lit when the sun is down", async () => {
    const { daylightAt } = await import("../../../../src/visuals/sky/daylight.js");
    const at = (f: number) => lampOn(daylightAt(f).night, daylightAt(f).glow);
    assert.equal(at(0.5), 0);
    assert.ok(at(0.735) > 0.05 && at(0.735) < 0.5, `dusk ${at(0.735)}`);
    assert.ok(at(0.8) > 0.9, `sundown ${at(0.8)}`);
    assert.ok(at(0.9) > 0.99);
  });

  test("a campfire's pool is faint by day but there; the town's windows glow more by night", () => {
    assert.ok(firePool(0) > 0 && firePool(0) < 0.12, `${firePool(0)}`);
    assert.equal(firePool(1), 1);
    assert.ok(townGlow(1) > 1 && townGlow(0) < 1);
  });
});

describe("air life by place", () => {
  test("each place has its own: fireflies by night in the field, pollen by day, wisps in Mistwood, dust in the quarry", () => {
    assert.ok(airAt("grass-field", 1).fireflies > 0.3 && airAt("grass-field", 0).fireflies === 0);
    assert.ok(airAt("grass-field", 0).pollen > 0.5 && airAt("grass-field", 1).pollen === 0);
    assert.ok(airAt("mistwood", 0).mist > 0 && airAt("mistwood", 0.5).fireflies > 0.5);
    assert.ok(airAt("quarry", 0).dust > 0 && airAt("quarry", 0).fireflies === 0);
    assert.equal(airAt("quarry", 0).leaves, 0);
  });

  test("the city has nothing glowing and only a few leaves", () => {
    for (const n of [0, 1]) {
      const a = airAt("kingdom", n);
      assert.equal(a.fireflies + a.pollen + a.dust + a.mist, 0);
      assert.ok(a.leaves <= 0.2);
    }
  });

  test("blending between two places goes smoothly from one to the other", () => {
    const a = airAt("grass-field", 0), b = airAt("quarry", 0);
    for (const k of AIR_KINDS) {
      assert.equal(blendAir(a, b, 0)[k], a[k]);
      assert.equal(blendAir(a, b, 1)[k], b[k]);
      assert.ok(Math.abs(blendAir(a, b, 0.5)[k] - (a[k] + b[k]) / 2) < 1e-9);
    }
  });
});

describe("emitters from the map", () => {
  const TOWN = testMap([
    ";;;;;;;;;;;;",
    ";HHHHHH;;L;;",
    ";HHHHHH;;;;;",
    ";HHHHHH;AA;;",
    ";HHHHHH;;;;;",
    ";;;;;;;;;;;;",
    ";;;;@;;;;;;;",
    ";;;;;;;;;;;;",
  ], "kingdom", { campfires: [{ x: 3, z: -1 }], pads: [{ x: -1.5, z: -2.5, view: 0 }] });
  const e = emittersOf(TOWN, TOWN.pads);

  test("a lamp post's light is at its lantern, one per lamp tile; the forge glows from each of its tiles", () => {
    assert.equal(e.lamps.length, 1);
    assert.deepEqual(e.lamps[0], { x: 3.5, y: EMITTER_Y.lantern, z: 2.5 });
    assert.equal(e.forges.length, 2);
  });

  test("campfires and pads are where the map says", () => {
    assert.deepEqual(e.campfires, [{ x: 3, y: EMITTER_Y.campfire, z: -1 }]);
    assert.deepEqual(e.pads, [{ x: -1.5, y: EMITTER_Y.pad, z: -2.5 }]);
  });

  test("chimney smoke leaves from above a house's roof, inside its footprint", () => {
    const rows = [";;;;;;;;;;;;;;;;"];
    for (let r = 0; r < 3; r++) rows.push(...Array(4).fill(";HHHH;HHHH;HHHH;"), ";;;;;;;;;;;;;;;;");
    const town = testMap(rows, "kingdom"), chimneys = emittersOf(town).chimneys;
    const houses = chunkScenery(town, town.bounds).ledges.filter((l) => l.house?.roof && l.house.ridge);
    assert.ok(chimneys.length > 0);
    assert.equal(chimneys.length, houses.filter((h) => h.house!.chimney).length);
    for (const c of chimneys) {
      const h = houses.find((l) => c.x >= l.rect.x && c.x <= l.rect.x + l.rect.w && c.z >= l.rect.z && c.z <= l.rect.z + l.rect.h);
      assert.ok(h, `${c.x}, ${c.z}`);
      assert.ok(c.y > h.topY);
    }
  });
});

describe("only the nearest emitters get particles", () => {
  const spots = [10, 2, 7, 30, 1, 5].map((x) => ({ x, y: 0, z: 0 }));

  test("nearest first, up to the count", () => {
    const out: number[] = [];
    assert.equal(nearestInto(spots, { x: 0, z: 0 }, 3, 100, out), 3);
    assert.deepEqual(out, [4, 1, 5]);
  });

  test("ones out of reach are left out, and the list follows the camera as it moves", () => {
    const out: number[] = [];
    nearestInto(spots, { x: 0, z: 0 }, 10, 8, out);
    assert.deepEqual(out, [4, 1, 5, 2]);
    nearestInto(spots, { x: 29, z: 0 }, 2, 100, out);
    assert.deepEqual(out, [3, 0]);
  });
});

describe("what feet kick up", () => {
  test("dust on paths and in the quarry, grass in tall grass, nothing in water or on lawns and paving", () => {
    assert.equal(kickAt("path", "grass-field"), "dust");
    assert.equal(kickAt("grass", "quarry"), "dust");
    assert.equal(kickAt("tallGrass", "mistwood"), "grass");
    assert.equal(kickAt("water", "quarry"), null);
    assert.equal(kickAt("grass", "grass-field"), null);
    assert.equal(kickAt("cobbles", "kingdom"), null);
  });
});
