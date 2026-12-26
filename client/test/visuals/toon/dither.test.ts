import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { BAYER4, bayerStep, ditherDrawn, ditherThreshold } from "../../../src/visuals/toon/dither.js";
import { SEE_THROUGH } from "../../../src/visuals/battle/occlusion.js";

const TILE = 4;
const cells = Array.from({ length: TILE * TILE }, (_, i) => ({ x: i % TILE, y: Math.floor(i / TILE) }));
const drawnIn = (shown: number, ox = 0, oy = 0) => cells.filter(({ x, y }) => ditherDrawn(shown, ox + x, oy + y));

describe("screen-door dithering of a fighter in the view's way", () => {
  test("the pattern is a 4x4 ordered (Bayer) matrix: every step 0..15 once", () => {
    assert.equal(BAYER4.length, 16);
    assert.deepEqual([...BAYER4].sort((a, b) => a - b), Array.from({ length: 16 }, (_, i) => i));
  });

  test("whole draws every pixel; nothing shown draws none", () => {
    assert.equal(drawnIn(1).length, 16);
    assert.equal(drawnIn(0).length, 0);
  });

  test("the share of pixels drawn matches how whole it's shown, to a sixteenth", () => {
    for (let k = 0; k <= 16; k++) assert.equal(drawnIn(k / 16).length, k, `at ${k}/16`);
    for (const shown of [0.1, 0.33, 0.5, 0.77, 0.99]) {
      assert.ok(Math.abs(drawnIn(shown).length / 16 - shown) <= 1 / 32 + 1e-9, `at ${shown}`);
    }
  });

  test("a fighter at the see-through floor keeps its share of pixels (6 of 16 at 40%)", () => {
    assert.equal(drawnIn(SEE_THROUGH.alpha).length, Math.round(SEE_THROUGH.alpha * 16));
  });

  test("fading in only adds pixels: one drawn stays drawn as it comes back", () => {
    for (const { x, y } of cells) {
      let was = false;
      for (let k = 0; k <= 64; k++) {
        const now = ditherDrawn(k / 64, x, y);
        assert.ok(now || !was, `(${x},${y}) dropped at ${k}/64`);
        was = now;
      }
    }
  });

  test("the pattern repeats every 4 pixels across the screen, fractional pixel centres included", () => {
    for (const { x, y } of cells) {
      assert.equal(ditherThreshold(x + 0.5, y + 0.5), ditherThreshold(x + 8, y + 12));
    }
  });

  test("spread out, not clumped: at half, no two drawn pixels touch side by side", () => {
    const drawn = new Set(drawnIn(0.5).map(({ x, y }) => `${x},${y}`));
    for (const key of drawn) {
      const [x, y] = key.split(",").map(Number) as [number, number];
      for (const [dx, dy] of [[1, 0], [0, 1]] as const) {
        assert.ok(!drawn.has(`${(x + dx) % TILE},${(y + dy) % TILE}`), `${key} touches`);
      }
    }
  });

  test("a quarter drawn is spread over the whole tile, one per 2x2 block", () => {
    const drawn = drawnIn(0.25);
    const blocks = new Set(drawn.map(({ x, y }) => `${x >> 1},${y >> 1}`));
    assert.equal(blocks.size, 4);
  });

  test("the shader's sum (two nested 2x2 steps, no array lookup) gives the same matrix", () => {
    for (const { x, y } of cells) assert.equal(bayerStep(x, y), BAYER4[y * TILE + x], `(${x},${y})`);
  });
});
