import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { CALM, FX_TIERS, fxBudget, fxFlag } from "../../../../src/visuals/battle/fx/tier.js";

describe("fight effects by tier", () => {
  test("low is the game as it was: nothing new drawn", () => {
    const low = FX_TIERS.low;
    assert.deepEqual([low.contact, low.footwork, low.trailShape, low.skillGlow, low.maxCards], [false, false, false, false, 0]);
  });

  test("each tier up allows at least as much", () => {
    const order = [FX_TIERS.low, FX_TIERS.medium, FX_TIERS.high, FX_TIERS.ultra];
    for (let i = 1; i < order.length; i++) {
      assert.ok(order[i]!.maxCards >= order[i - 1]!.maxCards);
      assert.ok(order[i]!.sparkShare >= order[i - 1]!.sparkShare || i === 1);
    }
  });

  test("calm dims flashes and cuts shake, whatever the tier", () => {
    for (const tier of ["low", "medium", "high", "ultra"] as const) {
      const calm = fxBudget(tier, true);
      assert.equal(calm.shakeShare, CALM.shakeShare);
      assert.ok(calm.flashShare < 0.5);
      assert.equal(calm.maxCards, FX_TIERS[tier].maxCards);
    }
  });

  test("the dev flag picks a tier, anything else none", () => {
    assert.equal(fxFlag("?debug&fx=low"), "low");
    assert.equal(fxFlag("?fx=max"), null);
    assert.equal(fxFlag(""), null);
  });
});
