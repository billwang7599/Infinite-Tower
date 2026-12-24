import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { Color3 } from "@babylonjs/core";
import { plaza, slabs } from "../../../src/visuals/arenas/floors.js";
import { arenaSky } from "../../../src/visuals/arenas/index.js";
import { floorTint, meanColor, stoneTint, wallTint } from "../../../src/visuals/arenas/stoneLight.js";
import { tone } from "../../../src/visuals/arenas/ramps.js";
import { daylightAt } from "../../../src/visuals/sky/daylight.js";
import { lightsAt } from "../../../src/visuals/sky/lights.js";
import { toHsv } from "../../../src/visuals/toon/tone.js";
import { gradeAt, graded } from "../../fixtures/drawnFighter.js";

const RADIUS = 16;
const FLOORS = { "stone-ruins": meanColor(plaza(RADIUS), RADIUS), quarry: meanColor(slabs(RADIUS), RADIUS) } as const;
/** The lower half of the frame, where the floor is, is darkened about this much by the vignette. */
const VIGNETTE = 0.85;

type Look = keyof typeof FLOORS;
const LOOKS = Object.keys(FLOORS) as Look[];
const HOURS = Array.from({ length: 200 }, (_, i) => i / 200);

/** Stone painted `paint` as it reaches the screen: its light, held to 1, on its paint, then the arena's grade. */
function onScreen(look: Look, fraction: number, paint: Color3, light: Color3) {
  const c = light.clampToRef(0, 1, new Color3()).multiply(paint).scale(VIGNETTE ** (1 / 2.2));
  const out = graded([c.r, c.g, c.b], gradeAt(arenaSky(look, "grass-field"), daylightAt(fraction).night)), { h, s } = toHsv(out);
  return { hue: h * 360, saturation: s, value: 0.2126 * out.r + 0.7152 * out.g + 0.0722 * out.b };
}

function floorAt(look: Look, fraction: number) {
  const l = lightsAt(arenaSky(look, "grass-field"), fraction), paint = FLOORS[look];
  const sky = l.skyLight.diffuse.scale(l.skyLight.intensity + l.fill.intensity * Math.max(0, -l.fill.direction.y));
  const body = l.body.diffuse.scale(l.body.intensity * Math.max(0, l.body.toLight.y));
  const tint = floorTint(paint, sky, body, daylightAt(fraction).night), all = sky.add(body);
  return { open: onScreen(look, fraction, paint, all.multiply(tint)), untinted: onScreen(look, fraction, paint, all),
    shade: onScreen(look, fraction, paint, sky.multiply(tint)) };
}

/** Orange to yellow, or blue: never the greens, violets and pinks between. So near grey that no hue shows is fine. */
const isStone = ({ hue, saturation }: { hue: number; saturation: number }) =>
  saturation < 0.06 || (hue >= 5 && hue <= 60) || (hue >= 200 && hue <= 236);
const say = (c: { hue: number; saturation: number }) => `hue ${c.hue.toFixed(0)}, saturation ${c.saturation.toFixed(2)}`;

describe("the arenas' stone through the day", () => {
  for (const look of LOOKS) {
    test(`the ${look} floor is a warm or a cool stone at every hour, open or in shade, never violet, pink or green`, () => {
      for (const f of HOURS) {
        const { open, shade } = floorAt(look, f);
        assert.ok(isStone(open), `open at ${f}: ${say(open)}`);
        assert.ok(isStone(shade), `in shade at ${f}: ${say(shade)}`);
        if (open.hue >= 200) assert.ok(open.saturation <= 0.18, `open at ${f} is blue: ${say(open)}`);
      }
    });

    test(`by day the open ${look} floor is drawn as it's painted`, () => {
      for (const f of [0.3, 0.5, 0.7]) {
        const { open, untinted } = floorAt(look, f);
        assert.ok(Math.abs(open.value - untinted.value) < 0.01 && Math.abs(open.hue - untinted.hue) < 3, `at ${f}: ${say(open)}`);
      }
    });

    // The evening's lift for a floor lost in long shadows drew its open patches near as bright as noon at nine.
    test(`once it's dark the open ${look} floor stays near midnight's brightness, never darker`, () => {
      const midnight = floorAt(look, 0).open.value;
      for (const f of HOURS) if (daylightAt(f).night > 0.99) {
        const { value } = floorAt(look, f).open;
        assert.ok(value >= 0.97 * midnight && value <= 1.35 * midnight, `at ${f}: ${value.toFixed(2)} against ${midnight.toFixed(2)}`);
      }
    });
  }

  test("the ruins' and the quarry's walls are never pink or violet in shade", () => {
    for (const [look, wall] of [["stone-ruins", tone("paleStone", 1)], ["quarry", tone("quarryStone", 0.9)]] as const) {
      for (const f of HOURS) {
        const { skyLight: { diffuse, ground, intensity } } = lightsAt(arenaSky(look, "grass-field"), f);
        const sky = diffuse.scale(intensity), low = ground.scale(intensity);
        const seen = onScreen(look, f, wall, Color3.Lerp(low, sky, 0.5).multiply(wallTint(wall, sky, low)));
        assert.ok(isStone(seen), `${look} at ${f}: ${say(seen)}`);
      }
    }
  });

  test("a turned light is as bright as it was", () => {
    const lum = (c: Color3) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
    const paint = FLOORS["stone-ruins"], light = new Color3(0.72, 0.77, 0.92), tint = stoneTint(paint, light);
    assert.ok(Math.abs(lum(light.multiply(paint)) - lum(light.multiply(tint).multiply(paint))) < 1e-6);
  });
});
