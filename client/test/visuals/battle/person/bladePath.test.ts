import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { gunzipSync, gzipSync } from "node:zlib";
import { describe, test } from "node:test";
import { handsAt, type HandsAt } from "../../../fixtures/bladePath.js";

/**
 * Saved from the toy-like body the fights were made on (SAVE_BLADE_PATH=1 writes them anew): each hand as its arm
 * reached it, `drawn` going round the body as it's drawn, `reached` straight for it.
 */
const SAVED = new URL("../../../fixtures/blade-path.json.gz", import.meta.url);
type Saved = Record<"drawn" | "reached", HandsAt[]>;
/** Metres for a place, and about 0.6° for a way. */
const CLOSE = 0.01;

function offs(now: HandsAt[], was: HandsAt[]): { what: string; off: number }[] {
  assert.deepEqual(now.map((h) => h.what), was.map((h) => h.what));
  return now.map((h, i) => ({ what: h.what, off: Math.max(...h.at.map((v, k) => Math.abs(v - was[i]!.at[k]!))) }));
}
const worst = (o: { what: string; off: number }[]) => o.reduce((a, b) => (b.off > a.off ? b : a));

describe("the 3D player's build never moves what the fight reads", () => {
  if (process.env.SAVE_BLADE_PATH) {
    writeFileSync(SAVED, gzipSync(JSON.stringify({ drawn: handsAt(), reached: handsAt(false) } satisfies Saved)));
  }
  const saved = JSON.parse(gunzipSync(readFileSync(SAVED)).toString()) as Saved;

  test("each arm reaches every hand, blade and shield to where the toy-like body's did, the way it did, in every guard, block, swing and move", () => {
    const w = worst(offs(handsAt(false), saved.reached));
    assert.ok(w.off <= CLOSE, `${w.what} is ${w.off.toFixed(3)} off`);
  });

  // Where the old blade's path now runs through the taller chest (the end of a rising cut, the start of a cut drawn
  // back over the shoulder, a shield held across), the arms go round it, as they always have, and the hand gives way a
  // little. A blade in both hands drawn back overhead lay through the new shoulder: its hilt rises clear; reeling with
  // the sword in the left hand, the blade knocked back across the chest gives way more.
  test("drawn going round the body, a hand gives way a little, and only now and then", () => {
    const o = offs(handsAt(), saved.drawn), moved = o.filter((h) => h.off > CLOSE);
    const overhead = (what: string) => /\btwo (light|heavy) tb\b|^-1 stagger/.test(what);
    const one = worst(o.filter((h) => !overhead(h.what))), two = worst(o.filter((h) => overhead(h.what)));
    assert.ok(one.off <= 0.06, `${one.what} is ${one.off.toFixed(3)} off`);
    assert.ok(two.off <= 0.16, `${two.what} is ${two.off.toFixed(3)} off`);
    assert.ok(moved.length <= o.length * 0.12, `${moved.length} of ${o.length} moved`);
  });
});
