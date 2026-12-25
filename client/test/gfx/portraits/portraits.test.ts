import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { LOOK_OPTIONS, type Look } from "@infinite-tower/shared";
import { bram } from "../../../src/gfx/portraits/busts/bram.js";
import { herald, heraldHead } from "../../../src/gfx/portraits/busts/herald.js";
import { hollis } from "../../../src/gfx/portraits/busts/hollis.js";
import { ilse, ilseHead } from "../../../src/gfx/portraits/busts/ilse.js";
import { maren, marenHead } from "../../../src/gfx/portraits/busts/maren.js";
import { player } from "../../../src/gfx/portraits/busts/player.js";
import { Canvas } from "../../../src/gfx/portraits/canvas.js";
import { rowSpans } from "../../../src/gfx/portraits/head.js";
import { PLAYER_HAIRS, SKIN } from "../../../src/gfx/portraits/ramps.js";

test("a filled shape covers the pixels whose middles are inside it", () => {
  const c = new Canvas(4, 4);
  c.fill("1,1! 3,1! 3,3! 1,3!", "#ffffff");
  assert.deepEqual(c.pixels.flatMap((p, i) => (p ? [i] : [])), [5, 6, 9, 10]);
});

test("a line is one pixel wide, with no doubled corners", () => {
  const c = new Canvas(5, 5);
  c.line("0.5,0.5 4.5,4.5", "#ffffff");
  assert.deepEqual(c.pixels.flatMap((p, i) => (p ? [i] : [])), [0, 6, 12, 18, 24]);
});

test("an outline marks only where a shape meets nothing", () => {
  const c = new Canvas(4, 1);
  c.fill("0,0! 4,0! 4,1! 0,1!", "#111111");
  c.pixels[3] = null;
  c.rim(new Uint8Array([1, 1, 1, 0]), "#ffffff");
  assert.deepEqual(c.pixels, ["#111111", "#111111", "#ffffff", null]);
});

test("a bad point or an unknown colour is told, not drawn", () => {
  const c = new Canvas(2, 2);
  assert.throws(() => c.fill("1,1 x", "#ffffff"), /Bad point/);
  assert.throws(() => c.stamp(0, 0, ["z"], {}), /No colour/);
});

const { hair: STYLES, hairColor: COLOURS } = LOOK_OPTIONS;
/** Which pixels are hair: those that change when only its colour does. */
const hairOf = (hair: Look["hair"]) => {
  const all = COLOURS.map((hairColor) => player({ hair, hairColor }).pixels);
  return all[0]!.map((_, i) => all.some((pixels) => pixels[i] !== all[0]![i]));
};
const playerBusts = Object.fromEntries(
  STYLES.flatMap((hair) => COLOURS.map((hairColor) => [`player (${hairColor}, ${hair})`, () => player({ hair, hairColor })])),
);

test("the player's hair is short and black until another is picked", () => {
  assert.deepEqual(player().pixels, player({ hair: "short", hairColor: "black" }).pixels);
});

test("every haircut has an outline of its own", () => {
  const outline = (hair: Look["hair"]) => player({ hair }).pixels.map(Boolean);
  STYLES.forEach((a, i) => STYLES.slice(i + 1).forEach((b) => {
    const [one, other] = [outline(a), outline(b)];
    assert.ok(one.filter((on, k) => on !== other[k]).length > 60, `${a} and ${b}`);
  }));
});

test("a hair colour changes only the hair, and is drawn wholly in its own tones", () => {
  for (const hair of STYLES) {
    const isHair = hairOf(hair);
    for (const hairColor of COLOURS) {
      const { pixels } = player({ hair, hairColor }), tones: readonly string[] = PLAYER_HAIRS[hairColor];
      isHair.forEach((on, i) => { if (on) assert.ok(tones.includes(pixels[i]!), `${hairColor} ${hair}: ${pixels[i]}`); });
    }
  }
});

test("one face under every haircut: where no hair falls on it, it is the same but for the hair's shade on the brow", () => {
  const short = player().pixels, underShort = hairOf("short");
  const SHADE_TO = 28, brow: readonly (string | null)[] = [SKIN.light[2], SKIN.light[3]];
  for (const hair of STYLES) {
    const { pixels } = player({ hair }), covered = hairOf(hair);
    for (let y = 18; y <= 43; y++) for (let x = 21; x <= 43; x++) {
      const i = y * 72 + x;
      if (covered[i] || underShort[i]) continue;
      if (y < SHADE_TO && brow.includes(pixels[i]!) && brow.includes(short[i]!)) continue;
      assert.equal(pixels[i], short[i], `${hair} at ${x},${y}`);
    }
    // The eyes, the mouth and the chin are never hidden.
    for (const [x, y] of [[24, 31], [33, 28], [30, 38], [30, 43], [34, 43]] as const) assert.ok(!covered[y * 72 + x], `${hair} at ${x},${y}`);
  }
});

for (const [name, draw] of Object.entries({ ...playerBusts, hollis, herald, bram, maren, ilse })) {
  test(`${name}'s bust is one size, in solid colours, and stands on the bottom edge`, () => {
    const c = draw();
    assert.deepEqual([c.width, c.height], [72, 72]);
    assert.ok(c.pixels.every((p) => p === null || /^#[0-9a-f]{6}$/.test(p)));
    assert.ok(c.pixels.slice(71 * 72).filter(Boolean).length > 50);
    assert.ok(c.pixels.slice(0, 72).every((p) => p === null), "headroom above the hair");
  });
}

const hash = (c: Canvas) => createHash("sha256").update(c.pixels.join()).digest("hex").slice(0, 16);

test("Hollis and Bram stay as approved, to the pixel", () => {
  assert.equal(hash(hollis()), "e2a6572ec8a30d4a");
  assert.equal(hash(bram()), "c89e3cecb42f6da8");
});

const TILTED = { herald: { head: heraldHead, draw: herald }, maren: { head: marenHead, draw: maren }, ilse: { head: ilseHead, draw: ilse } };

for (const [name, { head, draw }] of Object.entries(TILTED)) {
  test(`${name}'s near jaw climbs evenly from the chin, never more than a pixel a row`, () => {
    const ends = rowSpans(head.face).map(([, to]) => to).reverse();
    // The lowest row is the chin's own flat.
    ends.slice(1, -1).forEach((to, i) => {
      const step = ends[i + 2]! - to;
      assert.ok(step === 0 || step === 1, `a step of ${step} above ${to}`);
    });
  });

  test(`${name}'s chin and jaw show as given, over the collar and clear of the hair`, () => {
    const spans = rowSpans(head.face), { pixels } = draw();
    spans.slice(-5).forEach(([from, to], i) => {
      const y = head.face.top + spans.length - 5 + i;
      assert.equal(pixels[y * 72 + from], head.line);
      assert.equal(pixels[y * 72 + to], to <= head.chinTo ? head.line : head.skin[1]);
    });
  });

  test(`${name}'s neck is clearly narrower than the face`, () => {
    const spans = rowSpans(head.face), { pixels } = draw(), y = head.face.top + spans.length + 1;
    const row = pixels.slice(y * 72, (y + 1) * 72), skin: (string | null)[] = [head.skin[1], head.skin[2], head.skin[3]];
    const neck = row.filter((p) => skin.includes(p)).length, face = Math.max(...spans.map(([from, to]) => to - from + 1));
    assert.ok(neck > 5 && neck <= face * 0.65, `${neck} of ${face}`);
  });
}

test("the three have chins of their own", () => {
  const chins = Object.values(TILTED).map(({ head }) => rowSpans(head.face).slice(-8).join(" "));
  assert.equal(new Set(chins).size, 3);
});
