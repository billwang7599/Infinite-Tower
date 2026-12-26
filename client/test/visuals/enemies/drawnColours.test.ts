import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { arenaSky } from "../../../src/visuals/arenas/index.js";
import { FIGHTER_RAMPS, type FighterRampName } from "../../../src/visuals/toon/palette.js";
import { toHsv, type Rgb } from "../../../src/visuals/toon/tone.js";
import { drawnFighter, type Band } from "../../fixtures/drawnFighter.js";

// The shader-pack light's warm key by day is warmer and brighter than the old near-white one, so the day bounds allow a
// little more colour and value than midnight needs.
// Judged as they reach the screen, in the arena each is met in: the grade strengthens a colour's lean, so a slightly
// cool grey in the palette was a periwinkle wolf, and a tan next to steel a gold statue.
const HOURS = { noon: 0.5, midnight: 0 } as const;
const DAWN = 0.25;
/** The mire's floor at midnight, as filmed (its luma on screen): what lives there must stand off it. */
const MIRE_FLOOR_AT_MIDNIGHT = 0.12;
const WOODS = arenaSky("forest-clearing", "grass-field"), RUINS = arenaSky("stone-ruins", "grass-field");
const MIRE = arenaSky("mire", "mistwood"), QUARRY = arenaSky("quarry", "quarry");
const luma = (c: Rgb) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
const drawn = (name: FighterRampName, look: typeof WOODS, hour: number, band: Band) =>
  drawnFighter(FIGHTER_RAMPS[name], look, hour, band);

describe("the grey wolf as drawn", () => {
  for (const [hour, at] of Object.entries(HOURS)) {
    test(`is grey at ${hour}: neither blue nor sandy, lit or in shade`, () => {
      for (const name of ["wolfCoat", "wolfSaddle"] as const) for (const band of ["lit", "half", "shade"] as const) {
        const c = drawn(name, WOODS, at, band);
        assert.ok(c.b - c.r <= 0.035, `${name} ${band}: blue by ${(c.b - c.r).toFixed(3)}`);
        assert.ok(c.r - c.b <= 0.09, `${name} ${band}: brown by ${(c.r - c.b).toFixed(3)}`);
      }
    });

    test(`has clear values at ${hour}: a dark back, a grey coat, a pale belly and muzzle`, () => {
      const [back, coat, pale] = (["wolfSaddle", "wolfCoat", "wolfPale"] as const)
        .map((name) => luma(drawn(name, WOODS, at, "lit")));
      assert.ok(coat! - back! >= 0.18, `back ${back!.toFixed(2)}, coat ${coat!.toFixed(2)}`);
      assert.ok(pale! - coat! >= 0.18, `coat ${coat!.toFixed(2)}, pale ${pale!.toFixed(2)}`);
    });
  }
});

// Dawn and dusk are one light to a fighter: a low warm sun, which pushes every colour toward pink and up in value.
describe("the beasts by a low sun", () => {
  test("the wolf stays grey, not cream", () => {
    const coat = drawn("wolfCoat", WOODS, DAWN, "lit");
    assert.ok(luma(coat) <= 0.78, `value ${luma(coat).toFixed(2)}`);
    assert.ok(luma(drawn("wolfPale", WOODS, DAWN, "lit")) - luma(coat) >= 0.16, `its muzzle and belly paler: ${luma(drawn("wolfPale", WOODS, DAWN, "lit")).toFixed(2)}`);
  });

  test("the boar stays brown, not pink", () => {
    const hide = toHsv(drawn("boarHide", WOODS, DAWN, "lit"));
    assert.ok(hide.h >= 28 / 360 && hide.h <= 40 / 360, `hue ${(hide.h * 360).toFixed(0)}`);
    assert.ok(hide.s <= 0.42, `saturation ${hide.s.toFixed(2)}`);
  });
});

const gap = (a: Rgb, b: Rgb) => Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b);

describe("the wild boar as drawn", () => {
  for (const [hour, at] of Object.entries(HOURS)) {
    test(`is a dull dark brown at ${hour}, not terracotta, its bristle, belly and snout apart from it`, () => {
      const [hide, bristle, belly, snout] = (["boarHide", "boarBristle", "boarBelly", "boarSnout"] as const)
        .map((name) => drawn(name, WOODS, at, "lit")) as [Rgb, Rgb, Rgb, Rgb];
      assert.ok(hide.r > hide.g && hide.g > hide.b, "brown");
      assert.ok(toHsv(hide).s <= 0.45, `saturation ${toHsv(hide).s.toFixed(2)}`);
      assert.ok(luma(hide) - luma(bristle) >= 0.13, `bristle ${luma(bristle).toFixed(2)}, hide ${luma(hide).toFixed(2)}`);
      assert.ok(luma(belly) - luma(hide) >= 0.2 && luma(snout) - luma(hide) >= 0.2);
    });
  }
});

describe("the bog lurker as drawn", () => {
  for (const [where, look] of [["its mire", MIRE], ["a meadow", WOODS]] as const) {
    for (const [hour, at] of Object.entries(HOURS)) {
      test(`is a grey bog green in ${where} at ${hour}, its moss yellower and brighter, its belly pale`, () => {
        const [hide, moss, belly] = (["lurkerHide", "lurkerMoss", "lurkerBelly"] as const)
          .map((name) => drawn(name, look, at, "lit")) as [Rgb, Rgb, Rgb];
        assert.ok(hide.g > hide.r && hide.g > hide.b && toHsv(hide).s <= 0.32, `saturation ${toHsv(hide).s.toFixed(2)}`);
        assert.ok(gap(moss, hide) >= 0.15, `moss off the hide by ${gap(moss, hide).toFixed(2)}`);
        assert.ok(toHsv(hide).h - toHsv(moss).h >= 20 / 360, "a yellower green");
        assert.ok(toHsv(moss).s <= 0.68, `the moss isn't neon: ${toHsv(moss).s.toFixed(2)}`);
        assert.ok(luma(belly) - luma(hide) >= 0.2);
      });
    }
  }
});

describe("the mire's own foes at midnight", () => {
  test("the Bog Lurker's hide stands off the floor, lit or half lit, its lit side well off", () => {
    const [lit, half] = (["lit", "half"] as const).map((band) => luma(drawn("lurkerHide", MIRE, HOURS.midnight, band)));
    assert.ok(lit! - MIRE_FLOOR_AT_MIDNIGHT >= 0.12, `lit ${lit!.toFixed(2)}`);
    assert.ok(half! - MIRE_FLOOR_AT_MIDNIGHT >= 0.05, `half lit ${half!.toFixed(2)}`);
  });

  test("the Goblin Warlock's robe is lighter than the floor, and still purple", () => {
    const robe = drawn("goblinRobe", MIRE, HOURS.midnight, "lit");
    assert.ok(luma(robe) - MIRE_FLOOR_AT_MIDNIGHT >= 0.05, `robe ${luma(robe).toFixed(2)}`);
    assert.ok(robe.b > robe.r && robe.r > robe.g, "purple");
  });
});

describe("the Quarry Warden as drawn", () => {
  for (const [hour, at] of Object.entries(HOURS)) {
    test(`is grey stone at ${hour}, not periwinkle, in three clear values`, () => {
      const [dark, stone, pale] = (["wardenDark", "wardenStone", "wardenPale"] as const)
        .map((name) => drawn(name, QUARRY, at, "lit")) as [Rgb, Rgb, Rgb];
      for (const c of [stone, pale]) assert.ok(toHsv(c).s <= 0.16, `saturation ${toHsv(c).s.toFixed(2)}`);
      assert.ok(luma(stone) - luma(dark) >= 0.2 && luma(pale) - luma(stone) >= 0.15);
    });
  }
});

describe("the loot sack as drawn", () => {
  for (const [where, look] of [["the woods", WOODS], ["the ruins", RUINS], ["the mire", MIRE], ["the quarry", QUARRY]] as const) {
    for (const [hour, at] of Object.entries(HOURS)) {
      test(`is undyed canvas in ${where} at ${hour}: brown-grey, never white, its bone paler`, () => {
        const sack = drawn("sackcloth", look, at, "lit"), bone = drawn("bone", look, at, "lit");
        assert.ok(sack.r > sack.g && sack.g > sack.b && toHsv(sack).s >= 0.08 && toHsv(sack).s <= 0.36,
          `saturation ${toHsv(sack).s.toFixed(2)}`);
        assert.ok(luma(sack) <= 0.72, `value ${luma(sack).toFixed(2)}`);
        assert.ok(luma(bone) - luma(sack) >= 0.15, `bone ${luma(bone).toFixed(2)}, sack ${luma(sack).toFixed(2)}`);
      });
    }
  }
});

describe("the greatsword Kobold as drawn", () => {
  for (const [hour, at] of Object.entries(HOURS)) {
    test(`its hide stands off its steel at ${hour} by value and hue, and isn't gold`, () => {
      const hide = drawn("greatswordScales", RUINS, at, "lit"), steel = drawn("iron", RUINS, at, "lit");
      assert.ok(luma(steel) - luma(hide) >= 0.13, `hide ${luma(hide).toFixed(2)}, steel ${luma(steel).toFixed(2)}`);
      assert.ok(toHsv(steel).s < 0.2 && toHsv(hide).s <= 0.49, `saturation ${toHsv(hide).s.toFixed(2)}`);
      assert.ok(hide.r - hide.b > 0.12, "warm beside the cool steel");
    });

    test(`the three Kobolds' hides are told apart at ${hour}`, () => {
      const hides = (["koboldScales", "shieldScales", "greatswordScales"] as const).map((n) => drawn(n, RUINS, at, "lit"));
      for (const [i, a] of hides.entries()) for (const b of hides.slice(i + 1)) {
        assert.ok(Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b) >= 0.12);
      }
    });
  }
});
