import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import { MOODS } from "../../../src/visuals/mood/moods.js";
import { fillAt, SHADE_FILL, SHADE_FILL_NIGHT } from "../../../src/visuals/overworld/buildings.js";
import { townNightOf } from "../../../src/visuals/overworld/townNight.js";
import { lightsAt } from "../../../src/visuals/sky/lights.js";

const HOURS = { noon: 0.5, dusk: 0.77, night: 0, dawn: 0.27 };

/** The light on an upright side turned from the sun (or moon) and the fill: the scene's ambient, and half of each of
 * the sky light's colours. */
function shadeAt(t: number): [number, number, number] {
  const l = lightsAt(MOODS.hearth, t), half = l.skyLight.intensity / 2;
  const own = fillAt(SHADE_FILL, SHADE_FILL_NIGHT, townNightOf(l.body), new Color3());
  return (["r", "g", "b"] as const).map((k) =>
    l.ambient[k] * own[k] + (l.skyLight.diffuse[k] + l.skyLight.ground[k]) * half) as [number, number, number];
}

describe("the town's shade light", () => {
  // Short of green against its red and blue, it drew the hall's pale pillars with a pink band.
  test("is never pink or violet: its green is about the mean of its red and blue", () => {
    for (const [hour, t] of Object.entries(HOURS)) {
      const [r, g, b] = shadeAt(t), least = (r + b) / 2 - (hour === "night" ? 0.06 : 0.01);
      assert.ok(g >= least, `${hour}: green ${g.toFixed(2)} against ${r.toFixed(2)} and ${b.toFixed(2)}`);
    }
  });

  // Lifted at every hour alike to mend that, it lit a pillar's shaded foot a bright teal at midnight.
  test("by moonlight is a quiet grey-blue, neither teal nor bright", () => {
    for (const t of [0.97, 0, 0.03]) {
      const [r, g, b] = shadeAt(t), said = `at ${t}: ${[r, g, b].map((v) => v.toFixed(2)).join(" ")}`;
      assert.ok(b > r && b <= 1.4 * r, `blue, but not strongly, ${said}`);
      assert.ok(r >= 0.92 * g, `teal ${said}`);
      assert.ok(0.2126 * r + 0.7152 * g + 0.0722 * b <= 0.55, `bright ${said}`);
    }
  });
});
