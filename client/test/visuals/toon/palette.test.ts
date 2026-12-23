import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { FIGHTER_RAMPS } from "../../../src/visuals/toon/palette.js";
import { toHsv } from "../../../src/visuals/toon/tone.js";

const rgb = (hex: string) => ({ r: parseInt(hex.slice(1, 3), 16) / 255, g: parseInt(hex.slice(3, 5), 16) / 255,
  b: parseInt(hex.slice(5, 7), 16) / 255 });
const luma = (hex: string) => { const c = rgb(hex); return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b; };

describe("the fighters' ramps", () => {
  test("each runs light to mid to shade", () => {
    for (const [name, r] of Object.entries(FIGHTER_RAMPS)) {
      assert.ok(luma(r.light) > luma(r.mid) && luma(r.mid) > luma(r.shade), name);
    }
  });

  test("are muted: no skin, hide or coat is neon", () => {
    for (const name of ["koboldScales", "greatswordScales", "shieldScales", "boarHide", "wolfCoat"] as const) {
      assert.ok(toHsv(rgb(FIGHTER_RAMPS[name].mid)).s < 0.5, name);
    }
  });
});
