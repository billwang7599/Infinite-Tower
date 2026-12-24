import assert from "node:assert/strict";
import { test } from "node:test";
import { MOODS } from "../../../src/visuals/mood/moods.js";
import { SHADE_FILL } from "../../../src/visuals/overworld/buildings.js";
import { lightsAt } from "../../../src/visuals/sky/lights.js";

// An upright side turned from the sun and the fill has only the scene's ambient and half of each of the sky light's
// colours. Short of green against its red and blue, that light drew the hall's pale pillars with a pink band.
test("the town's shade light is never pink or violet: its green is about the mean of its red and blue", () => {
  for (const [hour, t] of Object.entries({ noon: 0.5, dusk: 0.77, night: 0, dawn: 0.27 })) {
    const l = lightsAt(MOODS.hearth, t), half = l.skyLight.intensity / 2;
    const [r, g, b] = (["r", "g", "b"] as const).map((k) =>
      l.ambient[k] * SHADE_FILL[k] + (l.skyLight.diffuse[k] + l.skyLight.ground[k]) * half);
    const least = (r! + b!) / 2 - (hour === "night" ? 0.06 : 0.01);
    assert.ok(g! >= least, `${hour}: green ${g!.toFixed(2)} against ${r!.toFixed(2)} and ${b!.toFixed(2)}`);
  }
});
