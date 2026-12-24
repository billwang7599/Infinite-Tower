import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { arenaSky } from "../../../src/visuals/arenas/index.js";
import { FIGHTER_RAMPS, type FighterRampName } from "../../../src/visuals/toon/palette.js";
import { type Rgb } from "../../../src/visuals/toon/tone.js";
import { drawnFighter, type Band } from "../../fixtures/drawnFighter.js";

// Judged as they reach the screen, in the arena each is met in: the grade strengthens a colour's lean, so a slightly
// cool grey in the palette was a periwinkle wolf.
const HOURS = { noon: 0.5, midnight: 0 } as const;
const WOODS = arenaSky("forest-clearing", "grass-field");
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
