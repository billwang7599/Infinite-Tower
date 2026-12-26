import assert from "node:assert/strict";
import { test } from "node:test";
import { PORTRAITS } from "../../../scripts/place-portraits.js";
import { readPng } from "../../../scripts/png.js";
import { PORTRAIT_NAMES } from "../../../src/gfx/portraits/pictures.js";
import { roundCuts, type Pixels } from "../../../src/gfx/portraits/roundCuts.js";

const SIZE = 64;
/** A white shape on nothing. */
function shape(on: (x: number, y: number) => boolean): Pixels {
  const data = new Uint8ClampedArray(SIZE * SIZE * 4);
  for (let i = 0; i < SIZE * SIZE; i++) if (on(i % SIZE, Math.floor(i / SIZE))) data.fill(255, i * 4, i * 4 + 4);
  return { width: SIZE, height: SIZE, data };
}
const solid = ({ width, data }: Pixels, x: number, y: number) => data[(y * width + x) * 4 + 3] === 255;
const tall = (p: Pixels, x: number) => Array.from({ length: p.height }, (_, y) => solid(p, x, y)).filter(Boolean).length;
const copy = (p: Pixels): Pixels => ({ ...p, data: p.data.slice() });

test("a shoulder cut off by the side is rounded down to it, and outlined", () => {
  const p = shape((x, y) => x >= 20 && y >= 24);
  roundCuts(p);
  const heights = Array.from({ length: SIZE - 40 }, (_, i) => tall(p, 40 + i));
  heights.slice(1).forEach((h, i) => assert.ok(h <= heights[i]!, `${heights}`));
  assert.equal(heights[0], 40, "untouched further in");
  assert.ok(heights.at(-1)! <= 20 && heights.at(-1)! > 0, `${heights.at(-1)}`);
  assert.ok(solid(p, SIZE - 1, SIZE - 1), "still stands on the bottom edge");
  for (let y = SIZE - tall(p, SIZE - 1); y < SIZE; y++) assert.ok(p.data[(y * SIZE + SIZE - 1) * 4]! < 60, `dark at ${y}`);
});

test("either side alike", () => {
  const right = shape((x, y) => x >= 20 && y >= 24), left = shape((x, y) => x < SIZE - 20 && y >= 24);
  roundCuts(right);
  roundCuts(left);
  for (let x = 0; x < SIZE; x++) assert.equal(tall(left, x), tall(right, SIZE - 1 - x), `${x}`);
});

test("a figure that keeps clear of the sides, or only just touches one, stays as it is", () => {
  for (const p of [shape((x, y) => x > 0 && x < SIZE - 1 && y > 9), shape((x, y) => x >= 20 && y >= SIZE - 5)]) {
    const before = copy(p);
    roundCuts(p);
    assert.deepEqual(p.data, before.data);
  }
});

test("no townsperson is left with a long straight cut, and only the sides change", () => {
  for (const name of Object.values(PORTRAIT_NAMES)) {
    const { width, height, rgba } = readPng(`${PORTRAITS}${name}.png`);
    const p: Pixels = { width, height, data: new Uint8ClampedArray(rgba) }, before = copy(p);
    roundCuts(p);
    for (const x of [0, width - 1]) {
      const was = tall(before, x);
      if (was >= 16) assert.ok(tall(p, x) <= was * 0.7, `${name}: ${was} to ${tall(p, x)} at ${x}`);
    }
    p.data.forEach((v, i) => {
      const x = Math.floor(i / 4) % width;
      if (v !== before.data[i]) assert.ok(x < 16 || x >= width - 16, `${name} at column ${x}`);
    });
  }
});
