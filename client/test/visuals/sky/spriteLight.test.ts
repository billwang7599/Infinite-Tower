import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import { gradeUnder } from "../../../src/visuals/mood/noon.js";
import { MOOD_NAMES, MOODS } from "../../../src/visuals/mood/moods.js";
import { holdSpriteLight } from "../../../src/visuals/sky/spriteLight.js";

// A face as a pixel person's is painted, and how it's exposed: its texture × its light, in gamma space, then linear.
const SKIN = [0.96, 0.8, 0.68];

describe("the light on a pixel person", () => {
  test("never blows a pale face out to white, in any land by day or night", () => {
    for (const name of MOOD_NAMES) for (const altDeg of [-40, 0, 4, 12, 45]) {
      const { exposure } = gradeUnder(MOODS[name], altDeg), light = holdSpriteLight(new Color3(3, 2.6, 2.2), exposure);
      const drawn = [light.r, light.g, light.b].map((l, k) => (l * SKIN[k]!) ** 2.2 * exposure);
      assert.ok(Math.max(...drawn) < 1, `${name} at ${altDeg}: ${drawn.map((v) => v.toFixed(2)).join(" ")}`);
      assert.ok(drawn[0]! - drawn[2]! > 0.25, `${name} at ${altDeg} keeps its warmth`);
    }
  });

  test("leaves a dim light as it is", () => {
    const dim = new Color3(0.2, 0.25, 0.3);
    assert.ok(holdSpriteLight(dim.clone(), 1.2).equals(dim));
  });
});
