import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import { copyLook, blendLook } from "../../../src/visuals/mood/look.js";
import { MOODS } from "../../../src/visuals/mood/moods.js";
import { CLOUD_LOOKS, cloudLookFor } from "../../../src/visuals/sky/cloudLook.js";
import { SKY_TIERS, skyTierFrom } from "../../../src/visuals/sky/tiers.js";

describe("the sky's quality tiers", () => {
  test("low draws today's sky: no clouds pass, no cloud shadows", () => {
    assert.equal(SKY_TIERS.low.clouds, "none");
    assert.equal(SKY_TIERS.low.shadows, false);
  });

  test("medium paints flat layers, high and ultra march, ultra with more steps", () => {
    assert.equal(SKY_TIERS.medium.clouds, "layered");
    assert.equal(SKY_TIERS.high.clouds, "marched");
    assert.equal(SKY_TIERS.ultra.clouds, "marched");
    assert.ok(SKY_TIERS.ultra.steps > SKY_TIERS.high.steps);
  });

  test("every pass that draws clouds does so below full resolution", () => {
    for (const t of Object.values(SKY_TIERS)) assert.ok(t.scale > 0 && t.scale <= 0.5);
  });

  test("a dev flag picks a tier; anything else keeps the given one", () => {
    assert.equal(skyTierFrom("?sky=ultra", "medium"), "ultra");
    assert.equal(skyTierFrom("?debug&sky=low", "high"), "low");
    assert.equal(skyTierFrom("?sky=bogus", "medium"), "medium");
    assert.equal(skyTierFrom("", "high"), "high");
  });
});

describe("a place's clouds", () => {
  test("each mood gets its own clouds", () => {
    assert.deepEqual(cloudLookFor(MOODS.gloam), CLOUD_LOOKS.gloam);
    assert.deepEqual(cloudLookFor(MOODS.meadow), CLOUD_LOOKS.meadow);
    assert.deepEqual(cloudLookFor(MOODS.dust), CLOUD_LOOKS.dust);
    assert.deepEqual(cloudLookFor(MOODS.hearth), CLOUD_LOOKS.hearth);
  });

  test("the Mistwood's cover is thick and low, the meadow's light and high", () => {
    const g = CLOUD_LOOKS.gloam, m = CLOUD_LOOKS.meadow;
    assert.ok(g.cover > m.cover + 0.3);
    assert.ok(g.baseM < m.baseM);
  });

  test("walking from one place to the next, the clouds pass smoothly between theirs", () => {
    const from = copyLook(MOODS.meadow);
    let last = cloudLookFor(from).cover;
    for (let i = 0; i < 60; i++) {
      blendLook(from, MOODS.gloam, 0.08);
      const cover = cloudLookFor(from).cover;
      assert.ok(cover >= last - 1e-9, "cover only grows toward the Mistwood's");
      assert.ok(cover - last < 0.12, `no jump (${last} to ${cover})`);
      last = cover;
    }
    assert.ok(Math.abs(last - CLOUD_LOOKS.gloam.cover) < 0.02);
  });

  test("a look unlike any mood still gets sensible clouds", () => {
    const odd = { ...copyLook(MOODS.meadow), sky: new Color3(0.9, 0.1, 0.1) };
    const c = cloudLookFor(odd);
    assert.ok(c.cover >= 0 && c.cover <= 1);
  });
});
