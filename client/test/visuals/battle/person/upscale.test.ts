import assert from "node:assert/strict";
import { test } from "node:test";
import { scale2x } from "../../../../src/visuals/battle/person/upscale.js";

const pic = (rows: string[]) => {
  const rgba = new Uint8ClampedArray(rows.length * rows[0]!.length * 4);
  rows.forEach((row, y) => [...row].forEach((c, x) => rgba.set(c === "#" ? [0, 0, 0, 255] : [255, 255, 255, 255],
    (y * row.length + x) * 4)));
  return { width: rows[0]!.length, height: rows.length, rgba };
};

test("Scale2x doubles a picture, keeps its colours, and rounds a diagonal's steps", () => {
  const out = scale2x(pic(["#..", ".#.", "..#"]));
  assert.equal(out.width, 6);
  const dark = (x: number, y: number) => out.rgba[(y * 6 + x) * 4] === 0;
  // The step between the first two dark pixels: its inside corner filled, its outside corner cut.
  assert.ok(dark(2, 1) && dark(1, 2), "the step's inside corners");
  assert.ok(dark(0, 0) && dark(5, 5));
  for (let i = 0; i < out.rgba.length; i += 4) assert.ok(out.rgba[i] === 0 || out.rgba[i] === 255);
});
