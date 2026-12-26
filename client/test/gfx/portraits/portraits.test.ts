import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { LOOK_OPTIONS, type Look } from "@infinite-tower/shared";
import { player } from "../../../src/gfx/portraits/busts/player.js";
import { Canvas } from "../../../src/gfx/portraits/canvas.js";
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

for (const [name, draw] of Object.entries(playerBusts)) {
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
  "player (black, short)": "0e746af614ed14fc",
  "player (brown, short)": "d16e844f89bb1720",
  "player (blonde, short)": "3ae86e7dc02c6bb2",
  "player (red, short)": "a2fc19454e6cbef0",
  "player (pink, short)": "6014c6039f8bc70a",
  "player (silver, short)": "14c61a198f4e9c94",
  "player (blue, short)": "c47acf3b467ca74d",
  "player (green, short)": "85d66dc912cc3522",
  "player (black, bob)": "bdd07854eee322db",
  "player (brown, bob)": "8bccdae0a41e34ee",
  "player (blonde, bob)": "54c3e8e9345e0c45",
  "player (red, bob)": "006bfaf59883496b",
  "player (pink, bob)": "a6f6bf4274d87e77",
  "player (silver, bob)": "be157ca87517fb43",
  "player (blue, bob)": "91d5947eceac7fb5",
  "player (green, bob)": "b58c8ee7db734350",
  "player (black, long)": "6728e978f51c765e",
  "player (brown, long)": "6b871d2e0f5decca",
  "player (blonde, long)": "aa5417e394567840",
  "player (red, long)": "ab63c89d7524339d",
  "player (pink, long)": "accc8d9c0c11dcd5",
  "player (silver, long)": "42fe31a35c738acc",
  "player (blue, long)": "45b3857c4ab0c8b4",
  "player (green, long)": "27d952f9ee73c50e",
  "player (black, ponytail)": "941dfde49096fc69",
  "player (brown, ponytail)": "0542d8707ee58f03",
  "player (blonde, ponytail)": "b88197ec81d88394",
  "player (red, ponytail)": "2e2850fe4c28a333",
  "player (pink, ponytail)": "5902d7481d8181b1",
  "player (silver, ponytail)": "4ac65e0dd5394c2c",
  "player (blue, ponytail)": "918cc889b9096282",
  "player (green, ponytail)": "72fc339b42f2f14c",
};

test("every finished portrait stays as it is, to the pixel", () => {
  assert.deepEqual(Object.fromEntries(Object.entries(playerBusts).map(([name, draw]) => [name, hash(draw())])), FINISHED);
});
