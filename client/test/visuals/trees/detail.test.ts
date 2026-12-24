import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { clearTiles, drawnAt, reaches, spanOf, type Detail, type Span } from "../../../src/visuals/trees/detail.js";
import { quality, QUALITY_TIERS as TIERS } from "../../../src/visuals/quality.js";

/** How much of a detail is there at a distance, as the shader fades it. */
const share = (d: number, s: Span): number => {
  const step = (from: number, to: number) => Math.min(1, Math.max(0, (d - from) / (to - from)));
  return Math.min(step(s.in, s.whole), 1 - step(s.out, s.gone));
};
const DETAILS: Detail[] = ["full", "mid", "far"];

describe("how finely a tree is drawn", () => {
  test("at any distance and tier a tree is whole: its details' shares add up to one, two of them at most", () => {
    for (const tier of TIERS) {
      quality.choose(tier);
      for (let d = 0; d < 80; d += 0.25) {
        const shares = DETAILS.map((k) => share(d, spanOf(k, reaches())));
        assert.ok(Math.abs(shares.reduce((a, b) => a + b) - 1) < 1e-6, `${tier} at ${d}: ${shares}`);
        assert.ok(shares.filter((s) => s > 0).length <= 2, `${tier} at ${d}`);
        DETAILS.forEach((k, i) => { if (shares[i]! > 0) assert.ok(drawnAt(d, spanOf(k, reaches())), `${tier}: ${k} left out at ${d}`); });
      }
    }
    quality.choose("auto");
  });

  test("better tiers draw fine trees further out", () => {
    const at = TIERS.map((t) => { quality.choose(t); return reaches(); });
    for (let i = 1; i < at.length; i++) assert.ok(at[i]!.mid > at[i - 1]!.mid && at[i]!.far > at[i - 1]!.far);
    quality.choose("auto");
  });

  test("the space before the eye is clear of leaves, but never as far as the walker", () => {
    for (const d of [2, 5, 10, 21]) assert.ok(clearTiles(d) > 0 && clearTiles(d) < d);
  });
});
