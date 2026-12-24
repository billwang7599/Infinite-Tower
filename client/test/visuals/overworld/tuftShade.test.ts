import assert from "node:assert/strict";
import { test } from "node:test";
import { MATRIX_FLOATS } from "../../../src/visuals/overworld/blades.js";
import { shadeTufts, TUFT_HEIGHT } from "../../../src/visuals/overworld/tuftShade.js";

const CHUNK = { x: 10, z: 20, w: 2, h: 2 }, PX = 16, W = CHUNK.w * PX;

/** One tuft's matrix, as blades.ts lays it out: its height on the diagonal, its foot in the last row. */
function tuft(x: number, z: number, height: number): Float32Array {
  const m = new Float32Array(MATRIX_FLOATS);
  m[5] = height;
  m[12] = x;
  m[14] = z;
  return m;
}

function shaded(...tufts: Float32Array[]): Uint8ClampedArray {
  const px = new Uint8ClampedArray(W * W * 4).fill(200);
  for (let i = 3; i < px.length; i += 4) px[i] = 255;
  for (const _ of shadeTufts(px, PX, CHUNK, tufts));
  return px;
}
const at = (px: Uint8ClampedArray, x: number, z: number, c: number) =>
  px[(Math.floor((CHUNK.z + CHUNK.h - z) * PX) * W + Math.floor((x - CHUNK.x) * PX)) * 4 + c]!;

test("a tuft shades the ground at its foot, less further out and nowhere far off", () => {
  const px = shaded(tuft(11, 21.5, 0.5));
  assert.ok(at(px, 11, 21.5, 0) < at(px, 11.12, 21.5, 0));
  assert.ok(at(px, 11.12, 21.5, 0) < 200);
  assert.equal(at(px, 11, 20.5, 0), 200);
  assert.ok(at(px, 11, 21.5, 0) < at(px, 11, 21.5, 2), "the shade is cool: the sky still lights it");
});

test("tufts standing together shade the ground once, not once each", () => {
  const one = shaded(tuft(11, 21, 0.5)), three = shaded(tuft(11, 21, 0.5), tuft(11, 21, 0.5), tuft(11, 21, 0.5));
  assert.deepEqual(three, one);
});

test("the alpha keeps how tall the grass stands, opaque where there's none and never near 0", () => {
  const low = shaded(tuft(11, 21, 0.2)), tall = shaded(tuft(11, 21, 5));
  assert.equal(at(low, 10.1, 20.1, 3), 255);
  assert.ok(at(low, 11, 21, 3) > at(tall, 11, 21, 3));
  assert.ok(at(tall, 11, 21, 3) >= 255 - TUFT_HEIGHT.alpha - 1);
});

test("a tuft on the chunk's edge, or past it, shades only what's inside", () => {
  assert.ok(at(shaded(tuft(10, 21, 0.5)), 10.01, 21, 0) < 200);
  assert.doesNotThrow(() => shaded(tuft(9.95, 22.05, 0.5), tuft(12.05, 19.95, 0.5)));
});
