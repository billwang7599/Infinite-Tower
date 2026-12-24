import assert from "node:assert/strict";
import { test } from "node:test";
import { QUARRY_GROUNDS, quarryTone } from "../../../../src/visuals/regions/quarry/smooth.js";
import type { GroundSpot } from "../../../../src/visuals/regions/smooth/grounds.js";

const lum = ([r, g, b]: readonly number[]) => 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
const spot = { tx: 0, tz: 0, kindAt: () => "grass", theme: "quarry" } as unknown as GroundSpot;

/** The share of points on 40×40 tiles of open quarry floor drawn as a stark mark: brighter than any floor tone, or a dark pebble foot. */
function starkShare(): number {
  const top = lum(quarryTone(1)), foot = lum(quarryTone(-0.6));
  let stark = 0, n = 0;
  for (let u = 0; u < 40; u += 0.013) for (let v = 0; v < 40; v += 0.37) {
    const l = lum(QUARRY_GROUNDS.grass(u, v, spot));
    if (l > top || l < foot) stark++;
    n++;
  }
  return stark / n;
}

test("the quarry floor's gravel is sparse and soft, not stamped all over it", () => {
  const share = starkShare();
  assert.ok(share < 0.002, `${(share * 100).toFixed(3)}% of the floor drawn as stark marks`);
});
