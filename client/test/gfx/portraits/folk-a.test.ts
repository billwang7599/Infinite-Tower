import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { bryn, brynHead } from "../../../src/gfx/portraits/busts/bryn.js";
import { corwin, corwinHead } from "../../../src/gfx/portraits/busts/corwin.js";
import { edda, eddaHead } from "../../../src/gfx/portraits/busts/edda.js";
import { fennick, fennickHead } from "../../../src/gfx/portraits/busts/fennick.js";
import { hob, hobHead } from "../../../src/gfx/portraits/busts/hob.js";
import { mirela, mirelaHead } from "../../../src/gfx/portraits/busts/mirela.js";
import { odo, odoHead } from "../../../src/gfx/portraits/busts/odo.js";
import { perrin, perrinHead } from "../../../src/gfx/portraits/busts/perrin.js";
import { wenna, wennaHead } from "../../../src/gfx/portraits/busts/wenna.js";
import { ysolde, ysoldeHead } from "../../../src/gfx/portraits/busts/ysolde.js";
import { trimToDome } from "../../../src/gfx/portraits/folk-a.js";
import { Canvas } from "../../../src/gfx/portraits/canvas.js";
import { rowSpans } from "../../../src/gfx/portraits/head.js";

const FOLK = {
  bryn: { draw: bryn, head: brynHead }, corwin: { draw: corwin, head: corwinHead }, edda: { draw: edda, head: eddaHead },
  fennick: { draw: fennick, head: fennickHead }, hob: { draw: hob, head: hobHead }, mirela: { draw: mirela, head: mirelaHead },
  odo: { draw: odo, head: odoHead }, perrin: { draw: perrin, head: perrinHead }, wenna: { draw: wenna, head: wennaHead },
  ysolde: { draw: ysolde, head: ysoldeHead },
};
const everyone = Object.entries(FOLK);

/** Hob is bull-necked and Wenna has a second chin, on purpose: a shadow of its own keeps the jaw clear of each. */
const BULL_NECKED = ["hob", "wenna"];
/** Their chins are under a beard. */
const BEARDED = ["corwin"];

for (const [name, { draw, head }] of everyone) {
  test(`${name}'s bust is one size, in solid colours, and stands on the bottom edge`, () => {
    const c = draw();
    assert.deepEqual([c.width, c.height], [72, 72]);
    assert.ok(c.pixels.every((p) => p === null || /^#[0-9a-f]{6}$/.test(p)));
    assert.ok(c.pixels.slice(71 * 72).filter(Boolean).length > 45);
    assert.ok(c.pixels.slice(0, 72).every((p) => p === null), "headroom above the hair");
  });

  test(`${name}'s near jaw climbs evenly from the chin, with no jump in its outline`, () => {
    const ends = rowSpans(head.face).map(([, to]) => to).reverse().filter((_, i, all) => i < all.length - 12);
    // The lowest row is the chin's own flat; a broad chin turns up over two rows.
    ends.slice(1, -1).forEach((to, i) => {
      const step = ends[i + 2]! - to;
      assert.ok(step >= 0 && step <= (i === 0 ? 2 : 1), `a step of ${step} above ${to}`);
    });
  });

  if (!BULL_NECKED.includes(name)) test(`${name}'s neck is clearly narrower than the face`, () => {
    const spans = rowSpans(head.face), { pixels } = draw(), y = head.face.top + spans.length + 1;
    const tones: (string | null)[] = [head.skin[1], head.skin[2], head.skin[3]];
    const neck = pixels.slice(y * 72, (y + 1) * 72).filter((p) => tones.includes(p)).length;
    const face = Math.max(...spans.map(([from, to]) => to - from + 1));
    assert.ok(neck > 5 && neck <= face * 0.65, `${neck} of ${face}`);
  });

  if (!BEARDED.includes(name)) test(`${name}'s chin shows over the collar`, () => {
    const spans = rowSpans(head.face), { pixels } = draw(), y = head.face.top + spans.length - 1;
    const [from, to] = spans.at(-1)!;
    assert.equal(pixels[y * 72 + from], head.line);
    // Toward the near side the line softens.
    assert.ok([head.line, head.skin[1]].includes(pixels[y * 72 + to]!));
  });
}

test("no two of them share a face", () => {
  const faces = everyone.map(([, { head }]) => rowSpans(head.face).slice(-12).join(" "));
  assert.equal(new Set(faces).size, faces.length);
});

test("each has a silhouette of their own", () => {
  const outlines = everyone.map(([name, { draw }]) => [name, draw().pixels.map(Boolean)] as const);
  outlines.forEach(([a, one], i) => outlines.slice(i + 1).forEach(([b, other]) => {
    assert.ok(one.filter((on, k) => on !== other[k]).length > 200, `${a} and ${b}`);
  }));
});

test("the big ones are broader than the slight ones", () => {
  const shoulders = ({ draw }: { draw: () => Canvas }) => draw().pixels.slice(71 * 72).filter(Boolean).length;
  const wide = [FOLK.hob, FOLK.bryn, FOLK.wenna].map(shoulders), slight = [FOLK.perrin, FOLK.mirela, FOLK.fennick, FOLK.odo, FOLK.ysolde].map(shoulders);
  assert.ok(Math.min(...wide) >= Math.max(...slight) + 8, `${wide} and ${slight}`);
});

test("clumps standing out from the crown go back to what was behind them, and the rest is outlined", () => {
  const c = new Canvas(3, 2), before = c.pixels.slice(), ramp = ["#000000", "#111111", "#222222", "#333333", "#444444", "#555555"] as const;
  c.pixels.fill(ramp[2]);
  trimToDome(c, ramp, new Uint8Array(6).fill(1), new Uint8Array([0, 1, 0, 1, 1, 1]), before, 1);
  assert.deepEqual(c.pixels, [null, ramp[0], null, ramp[0], ramp[2], ramp[0]]);
});

const hash = (c: Canvas) => createHash("sha256").update(c.pixels.join()).digest("hex").slice(0, 16);

/** Each finished drawing. A change here is a change to a finished picture: look at it before updating. */
const FINISHED = {
  bryn: "d2d036e3ab3a9efb",
  corwin: "ea466912c670c0f3",
  edda: "b91242cb0611a53e",
  fennick: "e672d1c71c8d1197",
  hob: "8214f2c218cdc891",
  mirela: "c8c858aae17ca877",
  odo: "2cb2aa2debf444a4",
  perrin: "31210f5aba839afe",
  wenna: "171a558a48fcc2e2",
  ysolde: "9078d34f6e99ece9",
};

test("every finished portrait stays as it is, to the pixel", () => {
  assert.deepEqual(Object.fromEntries(everyone.map(([name, { draw }]) => [name, hash(draw())])), FINISHED);
});
