import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { SACK_NECK_M, SACK_SIDES, SACK_TOP_M, sackRings } from "../../../src/visuals/battle/sackShape.js";

const radii = (ring: number[]) => {
  const cx = ring.filter((_, i) => i % 3 === 0).reduce((s, x) => s + x, 0) / SACK_SIDES;
  return Array.from({ length: SACK_SIDES }, (_, k) => Math.hypot(ring[3 * k]! - cx, ring[3 * k + 2]! / 0.88));
};
const mean = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;

describe("the loot sack's shape", () => {
  const rings = sackRings();
  test("sits on the floor and stays under knee height", () => {
    assert.equal(rings[0]![1], 0);
    assert.ok(Math.max(...rings.map((r) => r[1]!)) <= SACK_TOP_M + 1e-9);
  });
  test("is widest low down and gathered narrow at the neck, not a ball", () => {
    const widths = rings.map((r) => mean(radii(r))), widest = widths.indexOf(Math.max(...widths));
    assert.ok(rings[widest]![1]! < 0.15, "widest in the bottom third");
    const neck = rings.find((r) => r[1] === SACK_NECK_M)!;
    assert.ok(mean(radii(neck)) < 0.25 * Math.max(...widths), "a narrow neck");
  });
  test("is lumpy and folded, not smooth and round", () => {
    const spread = (r: number[]) => { const rs = radii(r); return (Math.max(...rs) - Math.min(...rs)) / mean(rs); };
    assert.ok(spread(rings.find((r) => r[1] === SACK_NECK_M)!) > 0.3, "folds gathered at the neck");
    assert.ok(Math.max(...rings.slice(1, 5).map(spread)) > 0.1, "lumps in the belly");
  });
});
