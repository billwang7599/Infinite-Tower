import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { slabs } from "../../../src/visuals/arenas/floors.js";
import { RAMPS, tone } from "../../../src/visuals/arenas/ramps.js";
import { FIGHTER_RAMPS } from "../../../src/visuals/toon/palette.js";

type Rgb = [number, number, number];
const hex = (h: string): Rgb => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as Rgb;
/** Warmth: red over blue, 0–255. Sandstone is warm, slate cool. */
const warmth = ([r, , b]: Rgb) => r - b;
const WARDEN = (["wardenStone", "wardenPale", "wardenDark"] as const)
  .flatMap((n) => { const r = FIGHTER_RAMPS[n]; return [r.light, r.mid, r.shade]; }).map(hex);

describe("the quarry and its giant", () => {
  test("the quarry's stone is warm sandstone, quiet: neither orange nor olive", () => {
    for (const h of RAMPS.quarryStone) {
      const [r, g, b] = hex(h);
      assert.ok(warmth([r, g, b]) >= 20, `${h} is not warm`);
      assert.ok(r - g <= 24 && g - b <= 30, `${h} leans orange`);
      assert.ok(g <= r, `${h} leans olive`);
    }
  });

  test("the Warden's slate stays apart from the quarry's stone in warmth, not only brightness", () => {
    const quarry = [...RAMPS.quarryStone.map(hex), ...[1.2, 1.45, 1.75].map((t) => tone("quarryStone", t).asArray()
      .map((c) => Math.round(c * 255)) as Rgb)];
    const floor = slabs(16), spots: Rgb[] = [];
    for (let x = -12; x <= 12; x += 1.37) for (let z = -12; z <= 12; z += 1.13) {
      spots.push(floor(x, z).map((c) => Math.round(c * 255)) as Rgb);
    }
    const warmestWarden = Math.max(...WARDEN.map(warmth));
    for (const c of [...quarry, ...spots]) {
      assert.ok(warmth(c) - warmestWarden >= 35, `quarry ${c} vs the Warden's warmest ${warmestWarden}`);
    }
  });
});
