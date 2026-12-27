import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { GENDERS, LOOK_OPTIONS, type Gender, type Hair, type Look } from "@infinite-tower/shared";
import { source } from "../../../scripts/player-portrait.js";
import { PLAYER_HAIRS } from "../../../src/gfx/look/palette.js";
import { PORTRAIT_SIZE } from "../../../src/gfx/portraits/pictures.js";
import { LINEN_TIE, TIE } from "../../../src/gfx/portraits/player/codes.js";
import { playerPortrait } from "../../../src/gfx/portraits/player/portrait.js";

const { hair: CUTS, hairColor: COLOURS } = LOOK_OPTIONS;
const SIZE = PORTRAIT_SIZE;
const cells = (gender: Gender, style: Hair["style"], color: Hair["color"] = "black"): (string | null)[] => {
  const { data } = playerPortrait({ name: "You", gender, hair: { style, color } });
  return Array.from({ length: SIZE * SIZE }, (_, i) =>
    data[i * 4 + 3] ? `#${[0, 1, 2].map((k) => data[i * 4 + k]!.toString(16).padStart(2, "0")).join("")}` : null);
};
const differing = (a: readonly unknown[], b: readonly unknown[]) => a.flatMap((v, i) => (v === b[i] ? [] : [i]));
const TIES: readonly (string | null)[] = [...Object.values(TIE), ...Object.values(LINEN_TIE)];

test("the data is what the pictures in client/art say", () => {
  assert.equal(readFileSync(new URL("../../../src/gfx/portraits/player/layers.ts", import.meta.url), "utf8"), source());
});

test("yours wears the hair and face you picked, drawn once; a save with no hair yet has the first cut", () => {
  const you = { name: "You", gender: "girl", hair: { style: "bob", color: "red" } } as const;
  assert.equal(playerPortrait(you), playerPortrait({ ...you, hair: { ...you.hair } }));
  assert.equal(playerPortrait({ name: "You", gender: "girl" }), playerPortrait({ name: "Else", gender: "girl", hair: { style: "short", color: "black" } }));
  assert.equal(playerPortrait(null).data.length, SIZE * SIZE * 4);
});

test("all 64 stand on the bottom edge with room over the hair, in solid pixels", () => {
  const seen = new Set<string>();
  for (const gender of GENDERS) for (const cut of CUTS) for (const colour of COLOURS) {
    const all = cells(gender, cut, colour);
    seen.add(all.join());
    assert.ok(all.slice(-SIZE).filter(Boolean).length > 60 && all.slice(0, SIZE * 6).every((c) => c === null), `${cut}`);
    const { data } = playerPortrait({ name: "You", gender, hair: { style: cut, color: colour } });
    assert.ok(data.every((v, i) => i % 4 !== 3 || v === 0 || v === 255));
  }
  assert.equal(seen.size, 64);
});

test("a hair colour changes only hair, and draws it wholly in its own six tones", () => {
  for (const gender of GENDERS) for (const cut of CUTS) {
    const black = cells(gender, cut);
    for (const colour of COLOURS.slice(1)) {
      const now = cells(gender, cut, colour), tones: readonly (string | null)[] = PLAYER_HAIRS[colour];
      for (const i of differing(black, now)) {
        const was = black[i]!, tone = (PLAYER_HAIRS.black as readonly string[]).indexOf(was);
        if (TIES.includes(was)) assert.ok(TIES.includes(now[i]!));
        else assert.ok(tone >= 0 && now[i] === tones[tone], `${colour} ${cut} at ${i % SIZE},${Math.floor(i / SIZE)}`);
      }
    }
  }
});

test("a boy's face differs only around the eyes, brows and cheeks: one body, head and mouth", () => {
  for (const cut of CUTS) {
    const changed = differing(cells("girl", cut), cells("boy", cut));
    assert.ok(changed.length > 60, `${cut}: ${changed.length}`);
    for (const i of changed) {
      const x = i % SIZE, y = Math.floor(i / SIZE);
      assert.ok(x >= 33 && x <= 73 && y >= 43 && y <= 70, `${cut} at ${x},${y}`);
    }
  }
});

test("the ponytail's tie shows against every hair colour, and no other cut has one", () => {
  const light = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  for (const colour of COLOURS) {
    const { light: tie } = colour === "red" ? LINEN_TIE : TIE;
    assert.ok(cells("girl", "ponytail", colour).filter((c) => c === tie).length > 25, colour);
    const base = light(PLAYER_HAIRS[colour as Look["hairColor"]][3]), apart = light(tie).map((v, i) => Math.abs(v - base[i]!));
    assert.ok(apart.reduce((a, b) => a + b) > 80, `${colour}: ${apart}`);
  }
  // The tunic has a red of its own: a tie is what turns to linen on red hair.
  const tied = (cut: Hair["style"]) => {
    const black = cells("girl", cut);
    return differing(black, cells("girl", cut, "red")).filter((i) => TIES.includes(black[i]!)).length;
  };
  assert.deepEqual(CUTS.filter((cut) => tied(cut) > 0), ["ponytail"]);
});

test("no hair covers an eye or the mouth", () => {
  const seen = CUTS.map((cut) => cells("boy", cut));
  for (const [x, y] of [[41, 57], [66, 54], [52, 71]] as const) {
    assert.equal(new Set(seen.map((all) => all[y * SIZE + x])).size, 1, `${x},${y}`);
  }
});
