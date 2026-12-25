import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { bette, betteHead } from "../../../src/gfx/portraits/busts/bette.js";
import { garrick, garrickHead } from "../../../src/gfx/portraits/busts/garrick.js";
import { harl, harlHead } from "../../../src/gfx/portraits/busts/harl.js";
import { hesper, hesperHead } from "../../../src/gfx/portraits/busts/hesper.js";
import { nim, nimHead } from "../../../src/gfx/portraits/busts/nim.js";
import { osric, osricHead } from "../../../src/gfx/portraits/busts/osric.js";
import { ottilie, ottilieHead } from "../../../src/gfx/portraits/busts/ottilie.js";
import { sorrel, sorrelHead } from "../../../src/gfx/portraits/busts/sorrel.js";
import { tamsin, tamsinHead } from "../../../src/gfx/portraits/busts/tamsin.js";
import { tobin, tobinHead } from "../../../src/gfx/portraits/busts/tobin.js";
import type { Canvas } from "../../../src/gfx/portraits/canvas.js";
import { rowSpans } from "../../../src/gfx/portraits/head.js";

const FOLK = {
  bette: { draw: bette, head: betteHead },
  garrick: { draw: garrick, head: garrickHead },
  harl: { draw: harl, head: harlHead },
  hesper: { draw: hesper, head: hesperHead },
  nim: { draw: nim, head: nimHead },
  osric: { draw: osric, head: osricHead },
  ottilie: { draw: ottilie, head: ottilieHead },
  sorrel: { draw: sorrel, head: sorrelHead },
  tamsin: { draw: tamsin, head: tamsinHead },
  tobin: { draw: tobin, head: tobinHead },
};
/** Whose chin a beard covers. */
const BEARDED = new Set(["tobin"]);
/** Whose side-whiskers lie over the near jaw. */
const WHISKERED = new Set(["harl"]);

const hash = (c: Canvas) => createHash("sha256").update(c.pixels.join()).digest("hex").slice(0, 16);

/** Each finished drawing: look at the picture before updating one. */
const FINISHED: Record<string, string> = {
  bette: "8a9649dd8e2193af",
  garrick: "fb34df8c2b8b2318",
  harl: "b383505a90b5f5a0",
  hesper: "392609a33cf393a4",
  nim: "7668b620ae27b956",
  osric: "0b5b13f27b18ec2b",
  ottilie: "b2d16ed4532a9ace",
  sorrel: "9e26ebb50c7eeabc",
  tamsin: "211fb0ce96fa3a75",
  tobin: "3c9e63e306797ca6",
};

test("each of the ten stays as it is, to the pixel", () => {
  assert.deepEqual(Object.fromEntries(Object.entries(FOLK).map(([name, { draw }]) => [name, hash(draw())])), FINISHED);
});

for (const [name, { draw, head }] of Object.entries(FOLK)) {
  const { width, height, pixels } = draw(), spans = rowSpans(head.face);

  test(`${name}'s bust is one size, in solid colours, and stands on the bottom edge`, () => {
    assert.deepEqual([width, height], [72, 72]);
    assert.ok(pixels.every((p) => p === null || /^#[0-9a-f]{6}$/.test(p)));
    assert.ok(pixels.slice(71 * 72).filter(Boolean).length > 45);
    assert.ok(pixels.slice(0, 72).every((p) => p === null), "headroom");
  });

  test(`${name}'s near jaw climbs evenly from the chin, never more than a pixel a row`, () => {
    const ends = spans.map(([, to]) => to).reverse();
    ends.slice(1, -1).forEach((to, i) => {
      const step = ends[i + 2]! - to;
      assert.ok(step === 0 || step === 1, `a step of ${step} above ${to}`);
    });
  });

  test(`${name}'s far cheek has no one-off jump`, () => {
    // The lowest row is the chin's own flat.
    const starts = spans.map(([from]) => from).slice(0, -1);
    starts.slice(1).forEach((from, i) => assert.ok(Math.abs(from - starts[i]!) <= 1, `${starts[i]} to ${from}`));
  });

  test(`${name}'s neck is clearly narrower than the face`, () => {
    const y = head.face.top + spans.length + 1, skin: (string | null)[] = [head.skin[1], head.skin[2], head.skin[3]];
    const neck = pixels.slice(y * 72, (y + 1) * 72).filter((p) => skin.includes(p)).length;
    assert.ok(neck > (BEARDED.has(name) ? 3 : 5) && neck <= Math.max(...spans.map(([from, to]) => to - from + 1)) * 0.78, `${neck}`);
  });

  if (!BEARDED.has(name)) test(`${name}'s chin and jaw show as given, clear of clothes and hair`, () => {
    spans.slice(-5).forEach(([from, to], i) => {
      const y = head.face.top + spans.length - 5 + i;
      assert.equal(pixels[y * 72 + from], head.line, `far side, row ${y}`);
      if (!WHISKERED.has(name)) assert.equal(pixels[y * 72 + to], to <= head.chinTo ? head.line : head.skin[1], `near side, row ${y}`);
    });
  });
}

test("no two share a jaw", () => {
  const jaws = Object.values(FOLK).map(({ head }) => rowSpans(head.face).slice(-14).map(([from, to]) => to - from).join());
  assert.equal(new Set(jaws).size, jaws.length);
});
