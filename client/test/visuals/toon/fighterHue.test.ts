import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { Color3 } from "@babylonjs/core";
import type { ArenaLook, Theme } from "@infinite-tower/shared";
import { ARENA_LOOKS, arenaSky } from "../../../src/visuals/arenas/index.js";
import { MOOD_NAMES, MOODS } from "../../../src/visuals/mood/moods.js";
import { lightsAt } from "../../../src/visuals/sky/lights.js";
import { CAP } from "../../../src/visuals/toon/cap.js";
import { FIGHTER_RAMPS } from "../../../src/visuals/toon/palette.js";
import { fighterLit, toHsv, type Rgb } from "../../../src/visuals/toon/tone.js";

// A fighter's cel light keeps the light's hue where a floor's material clamps it away, so fighters took the light's
// colour far more than the world: the slate Warden baby blue at midnight, the brown boar and the cream backpack orange in
// the morning, the green Kobold yellow. Each fighter keeps its own colour at every hour, with only a tint of the light.
const hex = (h: string): Rgb => { const c = Color3.FromHexString(h); return { r: c.r, g: c.g, b: c.b }; };
const COLOURS: Record<string, Rgb> = {
  "green Kobold": hex(FIGHTER_RAMPS.koboldScales.mid),
  "brown boar": hex(FIGHTER_RAMPS.boarHide.mid),
  "slate Warden": hex(FIGHTER_RAMPS.wardenStone.mid),
  "pale Warden": hex(FIGHTER_RAMPS.wardenPale.light),
  "grey wolf": hex(FIGHTER_RAMPS.wolfCoat.mid),
  "blue jacket": hex(FIGHTER_RAMPS.shieldBlue.mid),
  "cream backpack": hex("#8c8270"),
};
/** How far a colour's hue (degrees) and saturation may move from its own under any light, the twilight's blue included.
 * Before, the boar's saturation rose 0.2 in the morning, the Warden's 0.17 under the moon, the Kobold's hue fell 40. */
const HUE_DRIFT = 22, SATURATION_DRIFT = 0.15;
/** Under this saturation a colour is near grey: its hue is barely seen, only how far it leans. */
const GREY = 0.25;

const THEMES: Theme[] = ["grass-field", "mistwood", "kingdom", "quarry"];
const looks = [...MOOD_NAMES.map((m) => [m, MOODS[m]] as const),
  ...(Object.keys(ARENA_LOOKS) as ArenaLook[]).flatMap((a) => THEMES.map((t) => [`${a} in ${t}`, arenaSky(a, t)] as const))];
const hueGap = (a: number, b: number) => { const d = Math.abs(a - b) % 1; return Math.min(d, 1 - d) * 360; };
const rgb = (c: Color3): Rgb => ({ r: c.r, g: c.g, b: c.b });

describe("a fighter's colours under every light", () => {
  for (const [name, base] of Object.entries(COLOURS)) {
    test(`the ${name} keeps its hue and saturation at every hour, in every arena, lit and in shade`, () => {
      const own = toHsv(base);
      for (const [where, look] of looks) for (let i = 0; i <= 100; i++) {
        const t = i / 100, l = lightsAt(look, t);
        const sky = l.skyLight.diffuse.scale(l.skyLight.intensity);
        const sides = { lit: rgb(sky.add(l.body.diffuse.scale(l.body.intensity))), shade: rgb(sky) };
        for (const [side, light] of Object.entries(sides)) {
          const drawn = toHsv(fighterLit(base, light)), at = `${where} at ${t.toFixed(2)}, ${side}`;
          assert.ok(Math.abs(drawn.s - own.s) <= SATURATION_DRIFT,
            `${at}: saturation ${own.s.toFixed(2)} became ${drawn.s.toFixed(2)}`);
          if (own.s >= GREY) {
            assert.ok(hueGap(drawn.h, own.h) <= HUE_DRIFT,
              `${at}: hue ${(own.h * 360).toFixed(0)} became ${(drawn.h * 360).toFixed(0)}`);
          }
        }
      }
    });
  }

  test("the grey wolf's shaded side stays grey under the blue sky light: cool, not blue", () => {
    const own = toHsv(hex(FIGHTER_RAMPS.wolfCoat.mid)).s;
    for (const [where, look] of looks) for (let i = 25; i <= 75; i++) {
      const l = lightsAt(look, i / 100), s = toHsv(fighterLit(hex(FIGHTER_RAMPS.wolfCoat.mid), rgb(l.skyLight.diffuse))).s;
      assert.ok(s <= own + 0.08, `${where} at ${i / 100}: saturation ${own.toFixed(2)} became ${s.toFixed(2)}`);
    }
  });

  test("under the moon in its quarry the Warden reads as slate stone, not baby blue", () => {
    for (const [where, look] of looks.filter(([w]) => w.startsWith("quarry in "))) for (const t of [0, 0.05, 0.95]) {
      const l = lightsAt(look, t);
      const light = rgb(l.skyLight.diffuse.scale(l.skyLight.intensity).add(l.body.diffuse.scale(l.body.intensity)));
      for (const c of [FIGHTER_RAMPS.wardenStone.mid, FIGHTER_RAMPS.wardenPale.light]) {
        // A tint of the cool moon, no more (it was 0.36 for the slate, 0.30 for the pale).
        const s = toHsv(fighterLit(hex(c), light)).s, own = toHsv(hex(c)).s;
        assert.ok(s <= own + 0.1, `${where} at ${t}: ${c} saturation ${own.toFixed(2)} became ${s.toFixed(2)}`);
      }
    }
  });

  test("nothing pale is drawn past the soft ceiling, so it never blows out to white", () => {
    for (const [, look] of looks) for (let i = 0; i <= 100; i++) {
      const l = lightsAt(look, i / 100);
      const light = rgb(l.skyLight.diffuse.scale(l.skyLight.intensity).add(l.body.diffuse.scale(l.body.intensity)));
      for (const base of [hex(FIGHTER_RAMPS.wardenPale.light), hex(FIGHTER_RAMPS.boarTusk.light), hex("#d3ccb8")]) {
        const c = fighterLit(base, light);
        assert.ok(Math.max(c.r, c.g, c.b) <= CAP.ceiling + 1e-6);
      }
    }
  });

  test("the light still tints a fighter a little: a warm sun warmer, the moon cooler", () => {
    const grey = { r: 0.5, g: 0.5, b: 0.5 };
    const warm = fighterLit(grey, { r: 1.3, g: 1, b: 0.7 }), cool = fighterLit(grey, { r: 0.8, g: 1, b: 1.3 });
    assert.ok(warm.r > warm.b * 1.05, "a warm light leaves no warmth");
    assert.ok(cool.b > cool.r * 1.05, "the moon leaves no coolness");
  });
});
