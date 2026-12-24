import assert from "node:assert/strict";
import { test } from "node:test";
import { campfireLights } from "../../../src/visuals/regions/index.js";
import { daylightAt } from "../../../src/visuals/sky/daylight.js";
import { fireLevel } from "../../../src/visuals/sky/fireLight.js";
import { poolFalloff } from "../../../src/visuals/sky/lampFalloff.js";

const fire = campfireLights({ campfires: [{ x: 0, z: 0 }] })[0]!;
const at = (fraction: number) => fireLevel(fire.dayShare, daylightAt(fraction).night, daylightAt(fraction).glow);

test("a campfire's light by noon is a small warm heart, far below what it throws at night", () => {
  assert.ok(fire.dayShare !== undefined && fire.dayShare < 0.1, `${fire.dayShare}`);
  // What it adds to the ground 2 m out (range 10 m), against the noon sun's roughly 1: barely there.
  const noon = fire.intensity * at(0.5) * poolFalloff(2 / fire.rangeM);
  assert.ok(noon < 0.4, `noon ${noon}`);
  assert.equal(at(0), 1);
});

test("a campfire's light rises through dusk and is full by night", () => {
  assert.ok(at(0.77) > at(0.5) * 3, `dusk ${at(0.77)}`);
  assert.ok(at(0.9) > 0.99);
});

test("a map light with no day share burns the same at every hour", () => {
  assert.equal(fireLevel(undefined, 0, 0), 1);
  assert.equal(fireLevel(undefined, 1, 0), 1);
});

test("a campfire's light is a deep orange, so its dim outer ring over moonlit ground stays warm, never yellow-green", () => {
  const { r, g, b } = fire.color;
  assert.ok(g / r <= 0.45 && b / r <= 0.15, `${r} ${g} ${b}`);
});
