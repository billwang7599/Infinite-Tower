import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { Color3 } from "@babylonjs/core";
import type { ArenaLook, Theme } from "@infinite-tower/shared";
import { ARENA_LOOKS, arenaSky } from "../../../src/visuals/arenas/index.js";
import { MOOD_NAMES, MOODS } from "../../../src/visuals/mood/moods.js";
import { lightsAt } from "../../../src/visuals/sky/lights.js";
import { sunHeightAt } from "../../../src/visuals/sky/daylight.js";
import { FIGHTER_RAMPS } from "../../../src/visuals/toon/palette.js";
import { fighterLit, toHsv } from "../../../src/visuals/toon/tone.js";

// A sun far redder than blue turned the green Kobold yellow and blue cloth brown wherever it lit the side the camera
// sees (the ruins' morning), when a fighter's cel light kept the light's whole hue; now it keeps a tint (toon/tone.ts).
const GREEN = Color3.FromHexString(FIGHTER_RAMPS.koboldScales.mid), BLUE = Color3.FromHexString(FIGHTER_RAMPS.shieldBlue.mid);
// The ruins' noon draws the Kobold at a hue of about 56 and reads green; at 40 (the ruins' morning before) it read yellow.
const GREEN_LEAST_HUE = 44;
const THEMES: Theme[] = ["grass-field", "mistwood", "kingdom", "quarry"];
const looks = [...MOOD_NAMES.map((m) => MOODS[m]),
  ...(Object.keys(ARENA_LOOKS) as ArenaLook[]).flatMap((a) => THEMES.map((t) => arenaSky(a, t)))];

describe("the sun on a fighter, at every hour it's up", () => {
  test("a green foe stays green and blue cloth blue, warm light and all", () => {
    for (const look of looks) for (let t = 0.2; t <= 0.8; t += 0.01) {
      if (sunHeightAt(t).altDeg < 5) continue;
      const l = lightsAt(look, t);
      const light = l.body.diffuse.scale(l.body.intensity).add(l.skyLight.diffuse.scale(l.skyLight.intensity));
      const lit = (c: Color3) => { const d = fighterLit(c, light), h = toHsv(d); return { r: h.h * 360, g: h.s }; };
      const green = lit(GREEN), blue = lit(BLUE);
      assert.ok(green.r >= GREEN_LEAST_HUE, `green turned yellow at ${t.toFixed(2)}: hue ${green.r.toFixed(0)}`);
      assert.ok(blue.r >= 190 && blue.r <= 240 && blue.g >= 0.2,
        `blue cloth lost its blue at ${t.toFixed(2)}: hue ${blue.r.toFixed(0)}, saturation ${blue.g.toFixed(2)}`);
    }
  });
});
