import assert from "node:assert/strict";
import { test } from "node:test";
import { GROUND_LOOKS } from "../../../../src/visuals/overworld/groundMaterial.js";
import { ashlar } from "../../../../src/visuals/regions/kingdom/ashlar.js";
import { KINGDOM_TILES } from "../../../../src/visuals/regions/kingdom/tiles.js";
import type { GroundPaint } from "../../../../src/visuals/regions/tiles.js";

const luma = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
};

/** Paints a 64×64 patch and returns each pixel's luma. */
function paint(fn: GroundPaint): number[][] {
  const grid = Array.from({ length: 64 }, () => new Array<number>(64).fill(0));
  const pen = { rect: (x: number, y: number, w: number, h: number, c: string) => {
    for (let py = y; py < y + h; py++) for (let px = x; px < x + w; px++) if (px >= 0 && px < 64 && py >= 0 && py < 64) grid[py]![px] = luma(c);
  } };
  let seed = 1;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let y = 0; y < 64; y += 16) for (let x = 0; x < 64; x += 16) fn(pen as never, x, y, rand, () => true);
  return grid;
}

// The ground shader reads light and dark as slope: two neighbouring rows of very different shade tip a whole row toward
// the moon, which at night shows as bright blue lines along the courses. The steepest tilt stays gentle.
const MAX_SLOPE = 0.45;

for (const [name, fn] of [["paving", ashlar], ["cobbles", KINGDOM_TILES.cobbles.ground]] as const) {
  test(`Highmere ${name}: no neighbouring pixels tilt the ground steeply`, () => {
    const g = paint(fn), bump = GROUND_LOOKS.kingdom.pictureBump;
    let worst = 0;
    for (let y = 0; y < 63; y++) for (let x = 0; x < 63; x++) {
      worst = Math.max(worst, Math.abs(g[y + 1]![x]! - g[y]![x]!) * bump, Math.abs(g[y]![x + 1]! - g[y]![x]!) * bump);
    }
    assert.ok(worst <= MAX_SLOPE, `steepest slope ${worst.toFixed(2)} > ${MAX_SLOPE}`);
  });

  // Pale enough to read as cut stone at noon, but not so pale that the moon makes it glow.
  test(`Highmere ${name}: mean shade stays mid-pale`, () => {
    const g = paint(fn).flat(), mean = g.reduce((a, b) => a + b, 0) / g.length;
    assert.ok(mean >= 0.4 && mean <= 0.68, `mean luma ${mean.toFixed(2)}`);
  });
}
