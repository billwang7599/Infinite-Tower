import assert from "node:assert/strict";
import { describe, test } from "node:test";
import type { ArenaLook, Theme } from "@infinite-tower/shared";
import { ARENA_LOOKS, arenaSky } from "../../../src/visuals/arenas/index.js";
import { MOOD_NAMES, MOODS } from "../../../src/visuals/mood/moods.js";
import { lightsAt, SKY_VIOLET_SHARE } from "../../../src/visuals/sky/lights.js";

// In the sun's shadow the ground has only the sky light (and its fill, the same colour). A mood's lavender sky by the
// low sun's mauve twilight left it short of green, so the ruins' grey flagstones read as red-pink bands in every long
// shadow at dusk (time 0.77) and, fainter, at dawn (0.27); a violet-blue one, its green no more than its red, still drew
// faint pink there. The shade is the cool side of a warm key over a cool fill (moods.ts): sky blue or grey.
const THEMES: Theme[] = ["grass-field", "mistwood", "kingdom", "quarry"];
const looks = [...MOOD_NAMES.map((m) => [m, MOODS[m]] as const),
  ...(Object.keys(ARENA_LOOKS) as ArenaLook[]).flatMap((a) => THEMES.map((t) => [`${a}/${t}`, arenaSky(a, t)] as const))];
const lum = (c: { r: number; g: number; b: number }) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;

describe("the sky light, which is all the shade gets", () => {
  test("is never violet or pink: its green keeps near the mean of its red and blue", () => {
    for (const [name, look] of looks) for (let t = 0; t < 1; t += 0.01) {
      const c = lightsAt(look, t).skyLight.diffuse;
      const short = (c.r + c.b) / 2 - SKY_VIOLET_SHARE * Math.abs(c.b - c.r) - c.g;
      assert.ok(short <= 1e-6 * lum(c) + 1e-9,
        `${name} at ${t.toFixed(2)}: sky light ${[c.r, c.g, c.b].map((v) => v.toFixed(3)).join(", ")} is violet or pink`);
    }
  });
});
