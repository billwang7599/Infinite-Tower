import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { Color3 } from "@babylonjs/core";
import { copyLook } from "../../../src/visuals/mood/look.js";
import { MOOD_NAMES, MOODS } from "../../../src/visuals/mood/moods.js";
import type { ArenaLook, Theme } from "@infinite-tower/shared";
import { ARENA_LOOKS, arenaSky } from "../../../src/visuals/arenas/index.js";
import { REGION_LOOKS } from "../../../src/visuals/regions/index.js";
import { CASTS_SHADOW, lightsAt, skyColorAt } from "../../../src/visuals/sky/lights.js";

const lum = (c: Color3) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
// A standard material clamps its summed light at 1 per channel before its texture: what's drawn of that light.
const drawn = (c: Color3) => lum(c.clampToRef(0, 1, new Color3()));
const THEMES: Theme[] = ["grass-field", "mistwood", "kingdom", "quarry"];
// The shade is drawn no more than this share of the moonlit floor, so a moon shadow reads.
const SHADE_SHOWS = 0.8;
// The fill light (from the side away from the moon, never shadowed) on flat ground.
const fillOf = (l: ReturnType<typeof lightsAt>) => l.skyLight.diffuse.scale(l.fill.intensity * Math.max(0, -l.fill.direction.y));
const inShade = (l: ReturnType<typeof lightsAt>) => l.skyLight.diffuse.scale(l.skyLight.intensity).add(fillOf(l));

// What lands on flat ground facing up: the sky light in full, and the moon by how high it stands.
const onFloor = (l: ReturnType<typeof lightsAt>) => {
  const h = Math.max(0, l.body.toLight.y);
  return l.skyLight.diffuse.scale(l.skyLight.intensity).add(l.body.diffuse.scale(l.body.intensity * h));
};

describe("a place's night sky light", () => {
  test("Highmere's pale stone is lit a slightly cool grey at midnight, not saturated blue (it read as royal blue)", () => {
    const light = onFloor(lightsAt(MOODS.hearth, 0));
    assert.ok(light.b > light.r, `still cool: ${light}`);
    assert.ok(light.b / light.r < 1.5, `blue over red ${(light.b / light.r).toFixed(2)}`);
  });

  test("the arenas' stone is lit a cool grey at midnight, not saturated blue (it read as royal blue)", () => {
    const light = onFloor(lightsAt(MOODS.dust, 0));
    assert.ok(light.b > light.r, `still cool: ${light}`);
    assert.ok(light.b / light.r < 1.6, `blue over red ${(light.b / light.r).toFixed(2)}`);
  });

  test("a fight takes its arena's own night colours, lit no brighter than the arena allows nor than the region's fights", () => {
    for (const look of Object.keys(ARENA_LOOKS) as ArenaLook[]) for (const theme of THEMES) {
      const own = REGION_LOOKS[theme].env.moon, region = own.fight ?? own, { env } = ARENA_LOOKS[look];
      const { moon } = arenaSky(look, theme);
      assert.ok(moon.color.equals(env.moon.color) && moon.skyTint.equals(env.moon.skyTint) && moon.airTint.equals(env.moon.airTint));
      assert.equal(moon.intensity, Math.min(region.intensity, env.nightMost.intensity), `${look} in ${theme}`);
      assert.equal(moon.nightFill, Math.min(region.nightFill, env.nightMost.nightFill), `${look} in ${theme}`);
    }
  });

  // At midnight the ruins and the clearing drew like an overcast noon: the moon filled the material's clamp.
  test("every arena's midnight reads as night: its floor lit well under its noon, its sky darker still, yet never black", () => {
    for (const look of Object.keys(ARENA_LOOKS) as ArenaLook[]) {
      const sky = arenaSky(look, "grass-field"), at = (f: number) => drawn(onFloor(lightsAt(sky, f)));
      assert.ok(at(0) <= 0.8 * at(0.5), `${look}: ${at(0).toFixed(2)} at midnight against noon's ${at(0.5).toFixed(2)}`);
      assert.ok(at(0) >= 0.4, `${look}: ${at(0).toFixed(2)} at midnight loses the fighters`);
      assert.ok(lum(skyColorAt(sky, 0)) <= 0.45 * lum(skyColorAt(sky, 0.5)), `${look}'s sky`);
    }
    const ruins = (theme: Theme) => lum(onFloor(lightsAt(arenaSky("stone-ruins", theme), 0)));
    assert.ok(ruins("mistwood") < ruins("grass-field"), "the Mistwood stays darker");
  });

  test("a fight's shadows show at every hour with a sun or moon to cast them: the shade's own light stays under the material's clamp (the ruins' lifted sky light drew shade and moonlight the same, at midnight and again before dawn and after dusk)", () => {
    for (const look of Object.keys(ARENA_LOOKS) as ArenaLook[]) for (const theme of THEMES) for (let t = 0; t < 1; t += 0.01) {
      const l = lightsAt(arenaSky(look, theme), t);
      const body = lum(l.body.diffuse.scale(l.body.intensity * Math.max(0, l.body.toLight.y)));
      if (body < CASTS_SHADOW) continue;
      const shade = inShade(l), lit = onFloor(l).add(fillOf(l));
      assert.ok(drawn(shade) / drawn(lit) <= SHADE_SHOWS,
        `${look} in ${theme} at ${t.toFixed(2)}: shade drawn ${(drawn(shade) / drawn(lit)).toFixed(2)} of the lit floor`);
    }
  });

  test("the ruins' fight is lit a cool grey at midnight, not saturated blue (the stone, the ruins and the jacket read royal blue)", () => {
    const light = onFloor(lightsAt(arenaSky("stone-ruins", "grass-field"), 0));
    assert.ok(light.b > light.r, `still cool: ${light}`);
    assert.ok(light.b / light.r < 1.4, `blue over red ${(light.b / light.r).toFixed(2)}`);
  });

  test("the ruins' night sky (and so its fog) is a grey blue, not the pale day sky darkened to royal blue", () => {
    const sky = skyColorAt(arenaSky("stone-ruins", "grass-field"), 0);
    assert.ok(sky.b > sky.r, `still cool: ${sky}`);
    assert.ok(sky.b / sky.r < 1.6, `blue over red ${(sky.b / sky.r).toFixed(2)}`);
  });

  test("by day the night tints change nothing", () => {
    for (const name of MOOD_NAMES) {
      const plain = copyLook(MOODS[name]);
      plain.moon.skyTint = new Color3(1, 1, 1);
      plain.moon.airTint = new Color3(1, 1, 1);
      for (const f of [0.3, 0.5, 0.65]) {
        const [a, b] = [lightsAt(MOODS[name], f), lightsAt(plain, f)];
        assert.ok(a.skyLight.diffuse.equalsWithEpsilon(b.skyLight.diffuse, 1e-9), `${name} at ${f}`);
        assert.ok(skyColorAt(MOODS[name], f).equalsWithEpsilon(skyColorAt(plain, f), 1e-9), `${name}'s sky at ${f}`);
      }
    }
  });

  test("Grass Field's night is a cool grey-blue on its rocks and bark, not royal blue, and no brighter than it was", () => {
    const plain = copyLook(MOODS.meadow);
    plain.moon.skyTint = new Color3(1, 1, 1);
    plain.moon.color = new Color3(0.62, 0.72, 1);
    const light = onFloor(lightsAt(MOODS.meadow, 0)), before = onFloor(lightsAt(plain, 0));
    assert.ok(light.b > light.g && light.g > light.r, `still cool: ${light}`);
    assert.ok(light.b / light.r < 1.4, `blue over red ${(light.b / light.r).toFixed(2)}`);
    assert.ok(lum(light) <= lum(before) && light.g <= before.g, `grass no brighter: ${light} against ${before}`);
  });

  // At midnight the Grass Field drew its grass bright green, its trees lime and its ruins near white, brighter than its own
  // dusk on screen, while the Castle Ward and the Mistwood went dark: its moon and night sky were the brightest of all.
  test("Grass Field's midnight reads as night: its open ground lit well under its dusk, and no brighter than the city's night", () => {
    const midnight = lum(onFloor(lightsAt(MOODS.meadow, 0))), dusk = lum(onFloor(lightsAt(MOODS.meadow, 0.75)));
    assert.ok(midnight <= 0.65 * dusk, `midnight ${midnight.toFixed(3)} against dusk's ${dusk.toFixed(3)}`);
    const city = lum(onFloor(lightsAt(MOODS.hearth, 0)));
    assert.ok(midnight < city, `midnight ${midnight.toFixed(3)} against the city's ${city.toFixed(3)}`);
  });

  test("a fight in the Grass Field keeps its brighter night (foes stay readable), while the field's own night is darker", () => {
    const region = REGION_LOOKS["grass-field"].env.moon, fight = region.fight!;
    assert.ok(fight.intensity > region.intensity && fight.nightFill > region.nightFill);
    const clearing = arenaSky("forest-clearing", "grass-field").moon;
    assert.ok(clearing.intensity > region.intensity && clearing.nightFill > region.nightFill);
  });

  test("every place has a night tint of its own: the world's moonlit blue drew brown paths violet and stone royal blue", () => {
    for (const name of MOOD_NAMES) assert.ok(!MOODS[name].moon.skyTint.equals(new Color3(1, 1, 1)), name);
  });

  test("the Mistwood's midnight is cool, but grey enough that a brown path stays brown and the pad stone", () => {
    const light = onFloor(lightsAt(MOODS.gloam, 0));
    assert.ok(light.b > light.r && light.b / light.r < 1.5, `blue over red ${(light.b / light.r).toFixed(2)}`);
  });
});
