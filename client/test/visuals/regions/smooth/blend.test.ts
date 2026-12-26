import assert from "node:assert/strict";
import { describe, test } from "node:test";
import type { RegionArea, WorldMap } from "@infinite-tower/shared";
import { BLEND_TILES, nearBorder, themeShares } from "../../../../src/visuals/regions/smooth/blend.js";

const region = (id: string, theme: RegionArea["theme"], x: number, w: number): RegionArea =>
  ({ id, name: id, theme, area: { x, z: -20, w, h: 40 } });
// The Grass Field west of x = 0, Mistwood east of it, a second grass region further west.
const map = { regions: [region("gf", "grass-field", -40, 40), region("mw", "mistwood", 0, 40), region("wh", "grass-field", -80, 40)] } as
  Pick<WorldMap, "regions">;
const shareOf = (x: number, z: number, theme: string) => themeShares(map, x, z).find((s) => s.theme === theme)?.share ?? 0;

describe("the ground's blend between places", () => {
  test("deep inside a place, only its own ground", () => {
    assert.deepEqual(themeShares(map, -20, 3), [{ theme: "grass-field", share: 1 }]);
    assert.deepEqual(themeShares(map, 25, -7), [{ theme: "mistwood", share: 1 }]);
  });

  test("two regions of the same look never blend", () => {
    assert.deepEqual(themeShares(map, -40, 0), [{ theme: "grass-field", share: 1 }]);
  });

  test("the shares always add to one", () => {
    for (let x = -6; x <= 6; x += 0.37) {
      const total = themeShares(map, x, 1.3).reduce((a, s) => a + s.share, 0);
      assert.ok(Math.abs(total - 1) < 1e-9, `${x}: ${total}`);
    }
  });

  test("across the border the ground turns gradually, with no jump", () => {
    let last = shareOf(-BLEND_TILES * 3, 0, "mistwood");
    for (let x = -BLEND_TILES * 3; x <= BLEND_TILES * 3; x += 0.05) {
      const here = shareOf(x, 0, "mistwood");
      assert.ok(Math.abs(here - last) < 0.05, `jump at ${x.toFixed(2)}: ${last} to ${here}`);
      last = here;
    }
    assert.equal(shareOf(-BLEND_TILES * 3, 0, "mistwood"), 0);
    assert.equal(shareOf(BLEND_TILES * 3, 0, "mistwood"), 1);
  });

  test("the turn is spread over several tiles, not a line", () => {
    const mixed = [-2, -1, 0, 1, 2].filter((x) => { const s = shareOf(x, 4, "mistwood"); return s > 0.05 && s < 0.95; });
    assert.ok(mixed.length >= 3, `${mixed}`);
  });

  test("the border wanders: the half-way point moves along it", () => {
    const halfway = (z: number) => {
      for (let x = -10; x <= 10; x += 0.05) if (shareOf(x, z, "mistwood") >= 0.5) return x;
      return NaN;
    };
    const spots = [0, 5, 10, 15].map(halfway);
    assert.ok(Math.max(...spots) - Math.min(...spots) > 0.3, `${spots}`);
  });

  test("nearBorder tells which tiles need the blend", () => {
    assert.equal(nearBorder(map, -20, 0), false);
    assert.equal(nearBorder(map, -1, 0), true);
    assert.equal(nearBorder(map, 2, 0), true);
  });
});
