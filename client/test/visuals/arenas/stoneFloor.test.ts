import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { Color3 } from "@babylonjs/core";
import { plaza, slabs } from "../../../src/visuals/arenas/floors.js";
import { arenaSky } from "../../../src/visuals/arenas/index.js";
import { meanColor, stoneTint } from "../../../src/visuals/arenas/stoneFloor.js";
import { daylightAt } from "../../../src/visuals/sky/daylight.js";
import { lightsAt } from "../../../src/visuals/sky/lights.js";
import { toHsv } from "../../../src/visuals/toon/tone.js";
import { gradeAt, graded } from "../../fixtures/drawnFighter.js";

const RADIUS = 16;
const FLOORS = { "stone-ruins": meanColor(plaza(RADIUS), RADIUS), quarry: meanColor(slabs(RADIUS), RADIUS) } as const;
/** The lower half of the frame, where the floor is, is darkened about this much by the vignette. */
const VIGNETTE = 0.85;

/** The open floor as it reaches the screen at a time of day: all its light, held to 1, its paint, then the grade. */
function drawnFloor(look: keyof typeof FLOORS, fraction: number) {
  const sky = arenaSky(look, "grass-field"), l = lightsAt(sky, fraction), paint = FLOORS[look];
  const light = l.skyLight.diffuse.scale(l.skyLight.intensity + l.fill.intensity * Math.max(0, -l.fill.direction.y))
    .add(l.body.diffuse.scale(l.body.intensity * Math.max(0, l.body.toLight.y)));
  const tint = stoneTint(paint, light), c = light.multiply(tint).clampToRef(0, 1, new Color3()).multiply(paint);
  const v = VIGNETTE ** (1 / 2.2);
  const { h, s } = toHsv(graded([c.r * v, c.g * v, c.b * v], gradeAt(sky, daylightAt(fraction).night)));
  return { hue: h * 360, saturation: s, tint };
}

describe("the arenas' stone floors through the day", () => {
  for (const look of Object.keys(FLOORS) as (keyof typeof FLOORS)[]) {
    test(`the ${look} floor is a warm or a cool stone at every hour, never violet, pink or green`, () => {
      for (let i = 0; i < 200; i++) {
        const { hue, saturation } = drawnFloor(look, i / 200);
        // So near grey that its hue isn't seen.
        if (saturation < 0.05) continue;
        assert.ok(hue <= 60 || (hue >= 200 && hue <= 232), `${look} at ${i / 200}: hue ${hue.toFixed(0)}, saturation ${saturation.toFixed(2)}`);
        if (hue >= 200) assert.ok(saturation <= 0.18, `${look} at ${i / 200} is blue: ${saturation.toFixed(2)}`);
      }
    });

    test(`by day the ${look} floor is left as it's painted`, () => {
      for (const f of [0.3, 0.5, 0.7]) assert.ok(drawnFloor(look, f).tint.equalsWithEpsilon(new Color3(1, 1, 1), 1e-6), `at ${f}`);
    });
  }

  test("the tint keeps the floor as bright as it was", () => {
    const lum = (c: Color3) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
    const paint = FLOORS["stone-ruins"], light = new Color3(0.72, 0.77, 0.92), tint = stoneTint(paint, light);
    assert.ok(Math.abs(lum(light.multiply(paint)) - lum(light.multiply(tint).multiply(paint))) < 1e-6);
  });
});
