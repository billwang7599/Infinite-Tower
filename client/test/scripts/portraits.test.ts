import assert from "node:assert/strict";
import { mkdtempSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { NPC_IDS } from "@infinite-tower/shared";
import { eyeRows, faultOf, keyOf, place, PORTRAITS, readRows } from "../../scripts/place-portraits.js";
import { readPng, writePng, type Image } from "../../scripts/png.js";
import { PORTRAIT_NAMES, PORTRAIT_SIZE, portraitUrl } from "../../src/gfx/portraits/pictures.js";
import { NPC_LOOKS } from "../../src/visuals/npcs/index.js";

const MOST_EACH = 16 * 1024, MOST_TOGETHER = 256 * 1024;

test("everyone has a portrait of their own, under their own first name", () => {
  for (const npc of NPC_IDS) assert.equal(NPC_LOOKS[npc].name.split(" ")[0]!.toLowerCase(), PORTRAIT_NAMES[npc], npc);
  const files = NPC_IDS.map((npc) => portraitUrl(npc).replace("/portraits/", "")).sort();
  assert.equal(new Set(files).size, NPC_IDS.length);
  assert.deepEqual(readdirSync(PORTRAITS).sort(), files, "no picture missing and none left over");
});

test("every portrait is the right size, hard-edged and stands on its bottom edge", () => {
  for (const npc of NPC_IDS) assert.equal(faultOf(readPng(join(PORTRAITS, `${PORTRAIT_NAMES[npc]}.png`))), null, npc);
});

test("the portraits are small to load", () => {
  const sizes = readdirSync(PORTRAITS).map((name) => statSync(join(PORTRAITS, name)).size);
  assert.ok(Math.max(...sizes) <= MOST_EACH, `${Math.max(...sizes)}`);
  assert.ok(sizes.reduce((a, b) => a + b) <= MOST_TOGETHER);
});

/** A block of colour with a clear edge; `soft` makes one pixel half clear. */
function picture(colour: number, { size = PORTRAIT_SIZE, soft = false } = {}): Image {
  const rgba = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) rgba.set([colour, 20, 30, i % size < 4 ? 0 : 255], i * 4);
  if (soft) rgba[43] = 128;
  return { width: size, height: size, rgba };
}
const folder = () => mkdtempSync(join(tmpdir(), "portraits-"));

test("a picture written is the picture read back", () => {
  const dir = folder(), image = picture(200);
  writeFileSync(join(dir, "a.png"), writePng(image));
  assert.deepEqual(readPng(join(dir, "a.png")), image);
});

test("a new set goes in by name; whoever isn't in it is told, and other files are left out", () => {
  const from = folder(), to = folder();
  for (const name of ["wenna", "aldric", "player-short"]) writeFileSync(join(from, `${name}.png`), writePng(picture(90)));
  const { placed, missing } = place([from], to);
  assert.deepEqual(Object.keys(placed), ["aldric", "wenna"]);
  assert.equal(missing.length, NPC_IDS.length - 2);
  assert.deepEqual(readdirSync(to).sort(), ["aldric.png", "wenna.png"]);
  assert.equal(faultOf(readPng(join(to, "wenna.png"))), null);
});

test("one bad picture stops the whole set, and says whose and why", () => {
  const from = folder(), to = folder();
  writeFileSync(join(from, "wenna.png"), writePng(picture(90)));
  writeFileSync(join(from, "bram.png"), writePng(picture(90, { soft: true })));
  writeFileSync(join(from, "edda.png"), writePng(picture(90, { size: 64 })));
  assert.throws(() => place([from], to), /bram has 1 half-clear pixels\n {2}edda is 64x64/);
  assert.deepEqual(readdirSync(to), []);
  assert.throws(() => place([folder()], to), /Nobody's portrait/);
});

test("each comes from the first folder that has them", () => {
  const newest = folder(), older = folder(), to = folder();
  writeFileSync(join(newest, "bram.png"), writePng(picture(90)));
  for (const name of ["bram", "wenna"]) writeFileSync(join(older, `${name}.png`), writePng(picture(200)));
  assert.deepEqual(place([newest, older], to).placed, { bram: newest, wenna: older });
  assert.deepEqual([readPng(join(to, "bram.png")).rgba[16], readPng(join(to, "wenna.png")).rgba[16]], [90, 200]);
});

test("an eye row belongs to one picture: a new picture of the same person has none until it's read", () => {
  const to = folder();
  for (const name of Object.values(PORTRAIT_NAMES)) writeFileSync(join(to, `${name}.png`), writePng(picture(90)));
  const rows = { [keyOf("bram", picture(90))]: 70, [keyOf("wenna", picture(200))]: 40 }, { source, unread } = eyeRows(rows, to);
  assert.match(source, / bram: 70,/);
  assert.match(source, / wenna: 52,/);
  assert.equal(unread.length, NPC_IDS.length - 1);
  assert.ok(!unread.includes(keyOf("bram", picture(90))));
});

test("the eye rows shipped are those of the pictures shipped", () => {
  const { source } = eyeRows(readRows());
  assert.equal(readFileSync(new URL("../../src/gfx/portraits/eyeRows.ts", import.meta.url), "utf8"), source);
});
