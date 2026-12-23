import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { quality, QUALITY_TIERS } from "../../../src/visuals/quality.js";
import {
  followWaterTier, pinWaterTier, waterTier, waterTierFrom, type WaterTierName,
} from "../../../src/visuals/water/tiers.js";

describe("the water's tier", () => {
  test("is the game's quality tier, unless the dev flag ?water= asks for another", () => {
    for (const tier of QUALITY_TIERS) {
      assert.equal(waterTierFrom("", tier), tier);
      assert.equal(waterTierFrom("?water=low", tier), "low");
      assert.equal(waterTierFrom("?water=nonsense", tier), tier);
    }
  });

  test("follows the Graphics setting, and everything listening hears each change once", () => {
    const heard: WaterTierName[] = [];
    const off = followWaterTier((t) => heard.push(t));
    for (const tier of QUALITY_TIERS) {
      quality.choose(tier);
      assert.equal(waterTier(), quality.tier());
    }
    quality.choose("ultra");
    quality.choose("low");
    off();
    quality.choose("high");
    assert.equal(heard.at(-1), "low");
    assert.deepEqual(new Set(heard).size <= QUALITY_TIERS.length, true);
    assert.equal(heard.filter((t, i) => t === heard[i - 1]).length, 0, "no repeats");
  });

  test("a dev pin (the console's waterTier()) wins over the setting until cleared", () => {
    const heard: WaterTierName[] = [];
    const off = followWaterTier((t) => heard.push(t));
    quality.choose("high");
    pinWaterTier("low");
    assert.equal(waterTier(), "low");
    quality.choose("ultra");
    assert.equal(waterTier(), "low");
    assert.equal(heard.at(-1), "low");
    pinWaterTier(null);
    assert.equal(waterTier(), "ultra");
    assert.equal(heard.at(-1), "ultra");
    off();
  });
});
