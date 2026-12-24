import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { HUD_PLATE, HUD_QUIET, HUD_SHADE } from "../../../src/ui/components/styles.js";
import { contrast } from "../../fixtures/contrast.js";

/** WCAG AA for small text. */
const READABLE = 4.5;
/** The palest noon cloud as drawn, a night sky, and grass. */
const WORLD = ["#e6e6e6", "#10131c", "#4a7a30"];

describe("the HUD's text over the world", () => {
  for (const [name, text, backing] of [
    ["the arena's clock", "text-bone", HUD_PLATE], ["the leave key", HUD_QUIET, HUD_PLATE],
    ["your name, HP and the foe's name", "text-bone", HUD_SHADE], ["the HP you could have", HUD_QUIET, HUD_SHADE],
    ["a low HP number", "text-hp-text", HUD_SHADE],
  ] as const) {
    test(`${name} reads on the brightest sky and at night`, () => {
      for (const world of WORLD) {
        const c = contrast(text, backing, world);
        assert.ok(c >= READABLE, `${c.toFixed(1)} on ${world}`);
      }
    });
  }
  test("bare bone text on a cloud wouldn't", () => assert.ok(contrast("text-bone", null, WORLD[0]!) < 1.5));
});
