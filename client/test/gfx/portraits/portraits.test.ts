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
import { PLAYER_FACE, rowSpans, type FaceRows } from "../../../src/gfx/portraits/head.js";
import { EYES, PLAYER_HAIRS, SKIN } from "../../../src/gfx/portraits/ramps.js";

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
type Cut = Look["hair"];
const drawn = (hair: Cut, hairColor: Look["hairColor"] = "black") => player({ hair, hairColor });
/** Which pixels are hair: those that change when only its colour does. */
const hairOf = (cut: Cut) => {
  const all = COLOURS.map((hairColor) => drawn(cut, hairColor).pixels);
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
  for (const hair of STYLES) {
    const isHair = hairOf(hair);
    for (const hairColor of COLOURS) {
      const { pixels } = drawn(hair, hairColor), tones: readonly string[] = PLAYER_HAIRS[hairColor];
      isHair.forEach((on, i) => { if (on) assert.ok(tones.includes(pixels[i]!), `${hairColor} ${hair}: ${pixels[i]}`); });
    }
  }
});

test("one face under every haircut: where no hair falls on it, it is the same but for the hair's shade", () => {
  const short = player().pixels, underShort = hairOf("short");
  const SHADE_TO = 28, brow: readonly (string | null)[] = [SKIN.light[2], SKIN.light[3]];
  for (const hair of STYLES) {
    const { pixels } = drawn(hair), covered = hairOf(hair);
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
const LIMITS = { wide: 1.45, tall: 1.7 };

test("the crown sits close to the skull under every cut", () => {
  for (const cut of STYLES) {
    const hair = hairOf(cut), top = Math.floor(hair.indexOf(true) / 72);
    const height = (HEAD.eyes - top) / (HEAD.chin - HEAD.eyes);
    assert.ok(height > 1.5 && height <= LIMITS.tall, `${cut} stands ${height}`);
    // The tail stands behind the head.
    if (cut === "ponytail") continue;
    const widest = Math.max(...Array.from({ length: DOME_TO }, (_, y) => span(hair, y)).map(([from, to]) => to - from + 1));
    assert.ok(widest / HEAD.wide <= LIMITS.wide, `${cut} is ${widest} wide`);
  }
});

test("the top's outline is round: it only ever widens, in steps that never grow by more than a pixel", () => {
  for (const cut of STYLES) {
    const hair = hairOf(cut), top = Math.floor(hair.indexOf(true) / 72);
    const rows = Array.from({ length: DOME_TO - top }, (_, i) => span(hair, top + i));
    for (const side of cut === "ponytail" ? [0] as const : [0, 1] as const) {
      const steps = rows.slice(1).map((row, i) => (row[side] - rows[i]![side]) * (side ? 1 : -1));
      steps.forEach((step, i) => assert.ok(step >= 0 && step <= (steps[i - 1] ?? 5) + 1, `${cut}: ${steps}`));
    }
  }
});

test("the bob and the long hair hug the skull down to the jaw: no wider than the crown", () => {
  for (const cut of STYLES) {
    if (cut === "short" || cut === "ponytail") continue;
    const hair = hairOf(cut), [skullFrom, skullTo] = span(hair, DOME_TO - 1);
    for (let y = DOME_TO; y <= 34; y++) {
      const [from, to] = span(hair, y);
      assert.ok(from >= skullFrom - 1 && to <= skullTo + 1, `${cut} row ${y}: ${from}-${to}`);
    }
  }
});

test("the long hair falls past the shoulders on both sides", () => {
  const hair = hairOf("long"), lowest = (from: number, to: number) =>
    hair.reduce((low, on, i) => (on && i % 72 >= from && i % 72 <= to ? Math.floor(i / 72) : low), 0);
  assert.ok(lowest(0, 27) >= 54 && lowest(45, 71) >= 60, `${lowest(0, 27)} and ${lowest(45, 71)}`);
});

test("Ilse's crown is as slim as the player's", () => {
  const { pixels } = ilse(), top = pixels.map(Boolean);
  const widest = Math.max(...Array.from({ length: DOME_TO }, (_, y) => span(top, y)).map(([from, to]) => to - from + 1));
  assert.ok(widest / HEAD.wide <= LIMITS.wide, `${widest} wide`);
});

test("nothing shows through between the hair and the head", () => {
  for (const cut of STYLES) {
    if (cut === "short" || cut === "ponytail") continue;
    const { pixels } = drawn(cut), seen = new Set([0]), queue = [0];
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

/** Each finished drawing. A change here is a change to a picture Bill has approved: look at it before updating. */
const FINISHED = {
  hollis: "e2a6572ec8a30d4a",
  bram: "c89e3cecb42f6da8",
  herald: "13afeddab555c149",
  maren: "c429311681789375",
  ilse: "7b35e3b034e1304f",
  "player (black, short)": "4e69cb47abd18b50",
  "player (brown, short)": "e4801a26aedcf2a0",
  "player (blonde, short)": "3f65d3118ce80b8a",
  "player (red, short)": "06f9424ad7facda0",
  "player (pink, short)": "920a4ad0e82c1780",
  "player (silver, short)": "f5c0ec85375216f4",
  "player (blue, short)": "892c96361de15cde",
  "player (green, short)": "a38568f7d0a58f3c",
  "player (black, bob)": "54958bb2b6f7e3e5",
  "player (brown, bob)": "7ec13f3e8022ff14",
  "player (blonde, bob)": "8119d8ca6c45a919",
  "player (red, bob)": "64df027fdca01f0b",
  "player (pink, bob)": "c28b5ae42146ca71",
  "player (silver, bob)": "9125854b8daa1ecb",
  "player (blue, bob)": "f55a89ef731169a8",
  "player (green, bob)": "e0a4896fd294c6ff",
  "player (black, long)": "3dd3f06896cb4dcf",
  "player (brown, long)": "15f95c19d905c00f",
  "player (blonde, long)": "5b85ead3ed704e3d",
  "player (red, long)": "ee8cbd4250e77792",
  "player (pink, long)": "329d7205a34f779a",
  "player (silver, long)": "9129d95b93740308",
  "player (blue, long)": "6ba559e3bd7f3e46",
  "player (green, long)": "32875eb11ab32a77",
  "player (black, ponytail)": "50a66534fb5bf8b8",
  "player (brown, ponytail)": "b900ef8cf090daab",
  "player (blonde, ponytail)": "ab3dbfbbe0076f3a",
  "player (red, ponytail)": "24eb3747f0ff195e",
  "player (pink, ponytail)": "31de56114274e7f5",
  "player (silver, ponytail)": "da197f0887a519d1",
  "player (blue, ponytail)": "bcd522c5160ac7db",
  "player (green, ponytail)": "3387c11e2300ad6c",
};

test("every finished portrait stays as it is, to the pixel", () => {
  const all = { hollis, bram, herald, maren, ilse, ...playerBusts };
  assert.deepEqual(Object.fromEntries(Object.entries(all).map(([name, draw]) => [name, hash(draw())])), FINISHED);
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

test("the three have faces as big as the player's: the chin as low and at least as broad", () => {
  const bottom = ({ top, rows }: FaceRows) => top + rowSpans({ top, rows }).length - 1;
  const chin = (face: FaceRows) => { const [from, to] = rowSpans(face).at(-1)!; return to - from + 1; };
  for (const [name, { head }] of Object.entries(TILTED)) {
    assert.equal(bottom(head.face), bottom(PLAYER_FACE), name);
    assert.ok(chin(head.face) >= chin(PLAYER_FACE), `${name}'s chin is ${chin(head.face)} wide`);
  }
});

test("the three have level eyes: the far pupil only two pixels under the near one, as in Bill's sprite", () => {
  const pupils = { herald: EYES.blue[0], maren: EYES.teal[0], ilse: EYES.violet[0] };
  for (const [name, { draw }] of Object.entries(TILTED)) {
    const { pixels } = draw(), pupil = pupils[name as keyof typeof pupils];
    const topIn = (from: number, to: number) =>
      Math.floor(pixels.findIndex((p, i) => p === pupil && i % 72 >= from && i % 72 <= to) / 72);
    assert.equal(topIn(21, 26) - topIn(30, 38), 2, name);
  }
});

test("no background shows between Maren's jaw and the hair behind it", () => {
  const { pixels } = maren();
  for (let y = 28; y <= 41; y++) for (let x = 38; x <= 46; x++) assert.ok(pixels[y * 72 + x], `${x},${y}`);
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
