import assert from "node:assert/strict";
import { test } from "node:test";
import { NPC_BUSTS } from "../../../src/gfx/portraits/busts.js";
import type { Canvas } from "../../../src/gfx/portraits/canvas.js";
import { EYES } from "../../../src/gfx/portraits/ramps.js";

/** Faces with their own way of drawing eyes, and those from the plain face (plain-face.test.ts). */
const OWN_EYES = new Set(["bram", "herald", "hollis", "ilse", "maren", "butcher", "carver", "scavenger"]);

const IRIS = new Set<string | null>(Object.values(EYES).flatMap((ramp) => ramp.slice(0, 5)));

/** The iris in a part of the picture: its box, and how many pixels. */
function iris(c: Canvas, [left, right]: readonly [number, number]) {
  const xs: number[] = [], ys: number[] = [];
  for (let y = 26; y <= 34; y++) for (let x = left; x <= right; x++) {
    if (IRIS.has(c.pixels[y * c.width + x]!)) { xs.push(x); ys.push(y); }
  }
  return { width: Math.max(...xs) - Math.min(...xs) + 1, height: Math.max(...ys) - Math.min(...ys) + 1, top: Math.min(...ys), left: Math.min(...xs) };
}

for (const [name, draw] of Object.entries(NPC_BUSTS)) {
  if (OWN_EYES.has(name)) continue;
  test(`${name}'s eyes are a pair: one tilted line, one height, the far one a little narrower and clear of the edge`, () => {
    const c = draw(), near = iris(c, [32, 38]), far = iris(c, [21, 26]);
    assert.ok(far.width === near.width - 1 || far.width === near.width, `widths ${far.width} and ${near.width}`);
    assert.ok(Math.abs(far.height - near.height) <= 1, `heights ${far.height} and ${near.height}`);
    assert.equal(far.top - near.top, 3);
    assert.ok(far.left >= 23, `the far iris starts at ${far.left}`);
  });
}
