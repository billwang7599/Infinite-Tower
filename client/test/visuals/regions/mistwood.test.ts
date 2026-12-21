import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { GRASS_FIELD_PALETTE } from "../../../src/visuals/regions/grass-field/tiles.js";
import { MISTWOOD_PALETTE } from "../../../src/visuals/regions/mistwood/tiles.js";

// Relative luminance and contrast ratio as WCAG has them; the night grade washes hue out, so a path must stand
// out from the grass by brightness alone.
const channel = (v: number) => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
const luminance = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * channel(n >> 16) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
};

describe("Mistwood's paths", () => {
  const { grass, dirt } = MISTWOOD_PALETTE;

  test("a path stands out from the grass by brightness, so it reads at night", () => {
    assert.ok(contrast(dirt.base, grass.base) >= 1.6, `${contrast(dirt.base, grass.base).toFixed(2)}`);
    assert.ok(contrast(dirt.base, grass.light) >= 1.35, `${contrast(dirt.base, grass.light).toFixed(2)}`);
  });

  test("the path's edge is darker than the grass, drawing a line along it", () => {
    assert.ok(luminance(dirt.edge) < luminance(grass.dark));
  });

  test("the path stays no brighter than the Grass Field's, so the wood keeps its gloom", () => {
    assert.ok(luminance(dirt.base) <= luminance(GRASS_FIELD_PALETTE.dirt.base));
  });
});
