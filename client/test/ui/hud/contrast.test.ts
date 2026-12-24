import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { HUD_GLOW, HUD_HAZE, HUD_PLATE, HUD_QUIET } from "../../../src/ui/components/styles.js";
import { contrast } from "../../fixtures/contrast.js";

/** WCAG AA for small text. */
const READABLE = 4.5;
/** The palest noon cloud as drawn, a night sky, and grass. */
const WORLD = ["#e6e6e6", "#10131c", "#4a7a30"];

/** A stroke of the HUD's small letters, and the pixel beside it, which must be dark for the letter to read. */
const STROKE_PX = 1.6, BESIDE_PX = 0.5;
const normal = (x: number) => 1 / (1 + Math.exp(-1.702 * x)); // the bell curve's running total, within 0.01

/** The haze and the letters' own glow together, as one flat backing. */
function glowing(): string {
  let through = 1 - Number(/bg-pit\/(\d+)/.exec(HUD_HAZE)![1]) / 100;
  // CSS blurs by a bell curve half as wide as the radius it's given.
  for (const [, blurPx] of HUD_GLOW.matchAll(/0_0_(\d+)px/g)) {
    const sigma = Number(blurPx) / 2;
    through *= 1 - (normal((BESIDE_PX + STROKE_PX) / sigma) - normal(BESIDE_PX / sigma));
  }
  return `bg-pit/${Math.floor((1 - through) * 100)}`;
}

describe("the HUD's text over the world", () => {
  for (const [name, text, backing] of [
    ["the arena's clock", "text-bone", HUD_PLATE], ["the leave key", HUD_QUIET, HUD_PLATE],
    ["your name, HP and the foe's name", "text-bone", glowing()], ["the HP you could have", HUD_QUIET, glowing()],
    ["a low HP number", "text-hp-text", glowing()],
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
