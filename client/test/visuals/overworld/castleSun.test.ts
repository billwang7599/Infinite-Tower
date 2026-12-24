import { strict as assert } from "node:assert";
import { describe, test } from "node:test";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import { ARENA_LOOKS } from "../../../src/visuals/arenas/index.js";
import { MOODS } from "../../../src/visuals/mood/moods.js";
import { campfireLights } from "../../../src/visuals/regions/index.js";
import { CASTLE_SUN_MATCH, castleSunColor, castleSunFrom } from "../../../src/visuals/overworld/castleSun.js";
import { lightsAt } from "../../../src/visuals/sky/lights.js";

// The castle's material tells the sun from its other lights by colour alone (a light along the sun's colour is the sun),
// so it must look for the sun only when it changes it, never for the moon, and no other light may lie that close to it.
const rgb = (c: Color3) => [c.r, c.g, c.b];
const angle = (a: number[], b: number[]) => {
  const x = [a[1]! * b[2]! - a[2]! * b[1]!, a[2]! * b[0]! - a[0]! * b[2]!, a[0]! * b[1]! - a[1]! * b[0]!];
  return Math.atan2(Math.hypot(...x), a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!);
};
const times = Array.from({ length: 2001 }, (_, i) => i / 2000);
const body = (t: number, look = MOODS.hearth) => {
  const l = lightsAt(look, t);
  return { light: { diffuse: l.body.diffuse, metadata: { sun: l.body.sun } }, lights: l };
};

describe("which light the castle takes for the sun", () => {
  test("never the moon, in any look, however cold its colour", () => {
    for (const look of Object.values(MOODS)) for (const t of times) {
      const { light, lights } = body(t, look);
      if (!lights.body.sun) assert.equal(castleSunFrom(light), null, `moon at ${t}`);
    }
  });

  test("not the noon sun, which it leaves as it is", () => {
    for (const t of [0.46, 0.5, 0.54]) assert.equal(castleSunFrom(body(t).light), null, `at ${t}`);
  });

  test("the low sun at dawn and dusk", () => {
    for (const t of [0.25, 0.27, 0.73, 0.77]) {
      const { light } = body(t);
      assert.equal(castleSunFrom(light), light.diffuse, `at ${t}`);
      assert.notEqual(castleSunColor(light.diffuse), light.diffuse);
    }
  });

  test("nothing when there's no sky light, or the sun is black", () => {
    assert.equal(castleSunFrom(null), null);
    assert.equal(castleSunFrom({ diffuse: Color3.Black(), metadata: { sun: true } }), null);
    assert.equal(castleSunFrom({ diffuse: new Color3(1, 0.6, 0.6), metadata: undefined }), null);
  });

  test("no lamp, fire or sky light comes near the sun's colour while it's being changed", () => {
    const lamps = [
      ...campfireLights({ campfires: [{ x: 0, z: 0 }] } as never),
      ...Object.values(ARENA_LOOKS).flatMap((a) => a.lights?.(10) ?? []),
    ].map((l) => rgb(l.color));
    assert.ok(lamps.length > 0);
    for (const look of Object.values(MOODS)) for (const t of times) {
      const { light, lights } = body(t, look), sun = castleSunFrom(light);
      if (!sun) continue;
      const sky = rgb(lights.skyLight.diffuse), ground = rgb(lights.skyLight.ground);
      // The sky's hemisphere on a face looking down, sideways and up; the fill is the sky's colour.
      const hemisphere = [0, 0.5, 1].map((w) => ground.map((g, k) => g + (sky[k]! - g) * w));
      for (const c of [...lamps, ...hemisphere]) {
        const a = angle(c, rgb(sun));
        assert.ok(a > 10 * CASTLE_SUN_MATCH, `at ${t}: ${c.map((v) => v.toFixed(3))} is ${a.toExponential(2)} rad from the sun`);
      }
    }
  });
});
