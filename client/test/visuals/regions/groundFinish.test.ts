import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { finishGround, finishTile, type FinishTile } from "../../../src/visuals/regions/groundFinish.js";

const GRASS = {}, PATH = {}, PAD = {};

function run(tiles: (i: number, j: number) => FinishTile, fill: (tileI: number) => number) {
  const W = 3 * 16, px = new Uint8ClampedArray(W * 16 * 4);
  for (let y = 0; y < 16; y++) for (let x = 0; x < W; x++) px.fill(fill(Math.floor(x / 16)), (y * W + x) * 4, (y * W + x) * 4 + 3);
  const job = finishGround(px, 3, 1, tiles, { x: 0, y: 0 });
  let slices = 0;
  while (!job.next().done) slices++;
  return { px, at: (x: number, y: number) => px[(y * W + x) * 4]!, slices };
}

describe("finishing a chunk's ground", () => {
  test("a wall darkens the ground at its foot, fading out within a tile", () => {
    const { at } = run((i) => (i === 0 ? finishTile("ruinWall", null, false) : finishTile("path", PATH, false)), () => 200);
    assert.ok(at(16, 8) < 150, `foot ${at(16, 8)}`);
    assert.ok(at(24, 8) > at(16, 8));
    assert.equal(at(40, 8), 200);
  });

  test("two soft grounds fray into each other near their edge, and nowhere else", () => {
    const { at } = run((i) => (i === 1 ? finishTile("path", PATH, false) : finishTile("grass", GRASS, false)), (i) => (i === 1 ? 50 : 200));
    let swapped = 0;
    for (let y = 0; y < 16; y++) for (const x of [16, 17, 30, 31]) if (at(x, y) === 200) swapped++;
    assert.ok(swapped > 4, `swapped ${swapped}`);
    for (let y = 0; y < 16; y++) assert.equal(at(24, y), 50);
  });

  test("a crisp ground (the pad) keeps its edge", () => {
    const { at } = run((i) => (i === 1 ? finishTile("pad", PAD, false) : finishTile("grass", GRASS, false)), (i) => (i === 1 ? 50 : 200));
    for (let y = 0; y < 16; y++) for (const x of [16, 17, 30, 31]) assert.equal(at(x, y), 50);
  });

  test("it yields as it goes, so a chunk is finished across frames", () => {
    const { slices } = run(() => finishTile("grass", GRASS, true), () => 100);
    assert.ok(slices >= 1);
  });
});
