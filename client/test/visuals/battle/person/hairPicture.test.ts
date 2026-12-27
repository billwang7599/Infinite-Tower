import assert from "node:assert/strict";
import { test } from "node:test";
import { HAIR, PLAYER_HAIRS } from "../../../../src/gfx/look/palette.js";
import { BASE, DEEP, LIGHT, SHADOW, SHINE } from "../../../../src/gfx/look/pixels.js";
import { drawnTones, HAIR_STRIPS, hairPicture, hairTone } from "../../../../src/visuals/battle/person/hairPicture.js";

const STRIPS = Array.from({ length: HAIR_STRIPS }, (_, i) => i), STEPS = Array.from({ length: 200 }, (_, i) => (i + 0.5) / 200);
const shineOf = (strip: number) => STEPS.map((v) => STEPS.filter((u) => [LIGHT, SHINE].includes(hairTone(u, v, strip) as 4 | 5)).length / 200);

test("a lock is its own colour at the crown, and darkens at its edges and tips", () => {
  for (const strip of STRIPS) {
    assert.equal(hairTone(0.5, 0.1, strip), BASE);
    for (const u of [0.05, 0.95]) assert.deepEqual([hairTone(u, 0.1, strip), hairTone(u, 0.5, strip)], [BASE, SHADOW]);
    assert.equal(hairTone(0.5, 0.9, strip), SHADOW);
  }
  assert.equal(hairTone(0, 0.1), DEEP, "between the locks");
});

test("shine is broken flecks, never a band across a lock, and no two strips shine alike", () => {
  const shine = STRIPS.map(shineOf);
  assert.ok(shine[0]!.every((s) => s === 0), "the plain one, a beard's too");
  for (const strip of STRIPS.slice(1)) assert.ok(Math.max(...shine[strip]!) > 0.05 && Math.max(...shine[strip]!) < 0.6, `${strip}`);
  assert.equal(new Set(shine.map((s) => s.join())).size, HAIR_STRIPS);
});

test("near-black hair is drawn greyer and darker than its ramp, so the noon sun doesn't turn it navy; the rest keep theirs", () => {
  const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  for (const [name, ramp] of Object.entries(HAIR)) {
    const drawn = drawnTones(ramp)[BASE]!, own = rgb(ramp[BASE]);
    if (name !== "black") { assert.deepEqual(drawn, own, name); continue; }
    assert.ok(Math.max(...drawn) < Math.max(...own) && drawn[2]! - drawn[0]! < (own[2]! - own[0]!) / 2);
  }
  const black = drawnTones(PLAYER_HAIRS.black)[BASE]!;
  assert.ok(black[2]! - black[0]! < 11, `a player's black: ${black}`);
  const { width, height, rgba } = hairPicture(HAIR.black);
  assert.equal(rgba.length, width * height * 4);
});

test("a player's strongest colours are held back, so the noon sun doesn't make them glow, but stay their own hue and apart", () => {
  const chroma = (c: readonly number[]) => (Math.max(...c) - Math.min(...c)) / 255;
  const drawn = Object.values(PLAYER_HAIRS).map((ramp) => drawnTones(ramp)[BASE]!);
  for (const c of drawn) assert.ok(chroma(c) <= 0.41, `${c}`);
  const red = drawnTones(PLAYER_HAIRS.red)[BASE]!;
  assert.ok(red[0]! > 1.8 * red[1]! && red[0]! > 1.8 * red[2]!, `still red: ${red}`);
  assert.equal(new Set(drawn.map(String)).size, drawn.length);
});
