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
import { ALTERNATES } from "../../../src/gfx/portraits/busts/player-bob-long.js";
import { CROWNS } from "../../../src/gfx/portraits/busts/player-crown.js";
import { PLAYER_HAIR } from "../../../src/gfx/portraits/busts/player-styles.js";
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
/** Every cut that can be drawn, the ones waiting to be chosen between included. */
const CUTS = { ...PLAYER_HAIR, "bob B": ALTERNATES.bob, "long B": ALTERNATES.long };
type Cut = keyof typeof CUTS;
const CUT_NAMES = Object.keys(CUTS) as Cut[];
type Size = keyof typeof CROWNS;
const SIZES = Object.keys(CROWNS) as Size[];
/** Every cut on every crown. */
const HEADS = SIZES.flatMap((size) => CUT_NAMES.map((cut) => [cut, size] as const));
const drawn = (cut: Cut, hairColor: Look["hairColor"] = "black", size: Size = "slimmer") => player({ hairColor }, CUTS[cut], CROWNS[size]);
/** Which pixels are hair: those that change when only its colour does. */
const hairOf = (cut: Cut, size?: Size) => {
  const all = COLOURS.map((hairColor) => drawn(cut, hairColor, size).pixels);
  return all[0]!.map((_, i) => all.some((pixels) => pixels[i] !== all[0]![i]));
};
const playerBusts = Object.fromEntries(
  STYLES.flatMap((hair) => COLOURS.map((hairColor) => [`player (${hairColor}, ${hair})`, () => player({ hair, hairColor })])),
);

test("the player's hair is short and black until another is picked", () => {
  assert.deepEqual(player().pixels, player({ hair: "short", hairColor: "black" }).pixels);
});

test("every haircut has an outline of its own", () => {
  const outline = (cut: Cut) => drawn(cut).pixels.map(Boolean);
  STYLES.forEach((a, i) => STYLES.slice(i + 1).forEach((b) => {
    const [one, other] = [outline(a), outline(b)];
    assert.ok(one.filter((on, k) => on !== other[k]).length > 60, `${a} and ${b}`);
  }));
});

test("a hair colour changes only the hair, and is drawn wholly in its own tones", () => {
  for (const [hair, size] of HEADS) {
    const isHair = hairOf(hair, size);
    for (const hairColor of COLOURS) {
      const { pixels } = drawn(hair, hairColor, size), tones: readonly string[] = PLAYER_HAIRS[hairColor];
      isHair.forEach((on, i) => { if (on) assert.ok(tones.includes(pixels[i]!), `${hairColor} ${hair}: ${pixels[i]}`); });
    }
  }
});

test("one face under every haircut: where no hair falls on it, it is the same but for the hair's shade", () => {
  const short = player().pixels, underShort = hairOf("short");
  const SHADE_TO = 28, brow: readonly (string | null)[] = [SKIN.light[2], SKIN.light[3]];
  for (const [hair, size] of HEADS) {
    const { pixels } = drawn(hair, "black", size), covered = hairOf(hair, size);
    const besideHair = (i: number) => [-1, 1, -72, -73, -144].some((to) => covered[i + to]);
    for (let y = 18; y <= 43; y++) for (let x = 21; x <= 43; x++) {
      const i = y * 72 + x;
      if (covered[i] || underShort[i]) continue;
      if (y >= SHADE_TO && besideHair(i) && short[i] === SKIN.light[3] && pixels[i] === SKIN.light[2]) continue;
      if (y < SHADE_TO && brow.includes(pixels[i]!) && brow.includes(short[i]!)) continue;
      assert.equal(pixels[i], short[i], `${hair} at ${x},${y}`);
    }
    // The eyes, the mouth and the chin are never hidden.
    for (const [x, y] of [[24, 31], [33, 28], [30, 38], [30, 43], [34, 43]] as const) assert.ok(!covered[y * 72 + x], `${hair} at ${x},${y}`);
  }
});

const span = (hair: boolean[], y: number) => {
  const row = hair.slice(y * 72, (y + 1) * 72);
  return [row.indexOf(true), row.lastIndexOf(true)] as const;
};
/** The head's own landmarks: the far cheek to the back of the ear, and the eyes' middle down to the chin. */
const HEAD = { wide: 46 - 21 + 1, eyes: 29.5, chin: 43 };
/** The row where clumps may first stand out from the skull. */
const DOME_TO = 17;
/** At most this wide and this tall against the head; the reference is about 1.45 and 1.6. */
const LIMITS = { slim: { wide: 1.55, tall: 1.85 }, slimmer: { wide: 1.45, tall: 1.7 } };

for (const size of SIZES) test(`the ${size} crown sits close to the skull under every cut`, () => {
  for (const cut of CUT_NAMES) {
    const hair = hairOf(cut, size), top = Math.floor(hair.indexOf(true) / 72);
    const height = (HEAD.eyes - top) / (HEAD.chin - HEAD.eyes);
    assert.ok(height > 1.5 && height <= LIMITS[size].tall, `${cut} stands ${height}`);
    // The tail stands behind the head.
    if (cut === "ponytail") continue;
    const widest = Math.max(...Array.from({ length: DOME_TO }, (_, y) => span(hair, y)).map(([from, to]) => to - from + 1));
    assert.ok(widest / HEAD.wide <= LIMITS[size].wide, `${cut} is ${widest} wide`);
  }
});

test("the top's outline is round: it only ever widens, in steps that never grow by more than a pixel", () => {
  for (const [cut, size] of HEADS) {
    const hair = hairOf(cut, size), top = Math.floor(hair.indexOf(true) / 72);
    const rows = Array.from({ length: DOME_TO - top }, (_, i) => span(hair, top + i));
    for (const side of cut === "ponytail" ? [0] as const : [0, 1] as const) {
      const steps = rows.slice(1).map((row, i) => (row[side] - rows[i]![side]) * (side ? 1 : -1));
      steps.forEach((step, i) => assert.ok(step >= 0 && step <= (steps[i - 1] ?? 5) + 1, `${size} ${cut}: ${steps}`));
    }
  }
});

test("the bob and the long hair hug the skull down to the jaw: no wider than the crown", () => {
  for (const [cut, size] of HEADS) {
    if (cut === "short" || cut === "ponytail") continue;
    const hair = hairOf(cut, size), [skullFrom, skullTo] = span(hair, DOME_TO - 1);
    for (let y = DOME_TO; y <= 34; y++) {
      const [from, to] = span(hair, y);
      assert.ok(from >= skullFrom - 1 && to <= skullTo + 1, `${size} ${cut} row ${y}: ${from}-${to}`);
    }
  }
});

test("nothing shows through between the hair and the head", () => {
  for (const [cut, size] of HEADS) {
    if (cut === "short" || cut === "ponytail") continue;
    const { pixels } = drawn(cut, "black", size), seen = new Set([0]), queue = [0];
    for (let i = queue.pop(); i !== undefined; i = queue.pop()) for (const to of [i - 1, i + 1, i - 72, i + 72]) {
      if (pixels[to] === null && !seen.has(to)) { seen.add(to); queue.push(to); }
    }
    assert.deepEqual(pixels.flatMap((p, i) => (p === null && !seen.has(i) ? [`${i % 72},${Math.floor(i / 72)}`] : [])), [], cut);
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

test("Aldric's eyebrow is one straight bar, two pixels thick, with no step in it", () => {
  const { pixels } = herald(), plain: (string | null)[] = [SKIN.porcelain[2], SKIN.porcelain[3]];
  const marked = (y: number) => [30, 31, 32, 33, 34, 35, 36, 37].filter((x) => !plain.includes(pixels[y * 72 + x]!));
  assert.deepEqual([21, 22, 23, 24].map((y) => marked(y).length), [0, 6, 8, 0]);
  assert.deepEqual(marked(22), [30, 31, 32, 33, 34, 35]);
});

/** Maren's head hair, without the tail: the columns from her far temple to the tie. */
const MAREN_HEAD = Array.from({ length: 32 }, (_, i) => 19 + i);
const marenHair: readonly (string | null)[] = PLAYER_HAIRS.brown;

test("Maren's crown is round: it climbs to one summit and falls again, with no long flat", () => {
  const { pixels } = maren();
  const tops = MAREN_HEAD.map((x) => pixels.findIndex((p, i) => i % 72 === x && p !== null)).map((i) => Math.floor(i / 72));
  const summit = Math.min(...tops), first = tops.indexOf(summit), last = tops.lastIndexOf(summit);
  tops.forEach((y, i) => {
    if (i > 0 && i <= first) assert.ok(y <= tops[i - 1]!, `column ${i + 19}`);
    if (i > first) assert.ok(y >= tops[i - 1]!, `column ${i + 19}`);
  });
  assert.ok(last - first < 10, `flat for ${last - first + 1}`);
});

test("Maren's fringe sweeps down from over the near eye to the far temple in one line", () => {
  const { pixels } = maren();
  const ends = [26, 28, 30, 32, 34, 36, 38].map((x) => {
    let y = 12;
    while (marenHair.includes(pixels[y * 72 + x]!)) y++;
    return y;
  });
  ends.slice(1).forEach((y, i) => assert.ok(y <= ends[i]!, ends.join()));
  assert.ok(ends[0]! - ends.at(-1)! >= 6, ends.join());
});
