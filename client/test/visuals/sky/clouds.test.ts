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

  test("every tier over low bakes the same clouds, finer as it rises", () => {
    const { medium, high, ultra } = SKY_TIERS;
    for (const t of [medium, high, ultra]) assert.equal(t.clouds, "baked");
    assert.ok(medium.mapPx < high.mapPx && high.mapPx < ultra.mapPx);
    assert.ok(medium.steps < high.steps && high.steps < ultra.steps);
  });

  test("a frame bakes only a sliver of the picture: far fewer texels than the screen has", () => {
    for (const t of [SKY_TIERS.medium, SKY_TIERS.high, SKY_TIERS.ultra]) assert.ok(t.mapPx ** 2 / t.strips < 100_000);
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

  test("at noon a cloud's sunny side reads white, warm at most, never mud; its underside no warmer than the sky", () => {
    // The meadow's clouds read white; the city's and the quarry's may be a touch warmer, no more.
    const warmth = (name: "meadow" | "hearth" | "dust") => {
      const sun = MOODS[name].sun.color, lit = CLOUD_LOOKS[name].lit;
      return (sun.b * lit[2]) / (sun.r * lit[0]);
    };
    for (const name of ["meadow", "hearth", "dust"] as const) {
      const shade = CLOUD_LOOKS[name].shade;
      assert.ok(warmth(name) > warmth("meadow") * 0.88, `${name}'s sunny side blue/red ${warmth(name).toFixed(2)}`);
      const fog = MOODS[name].sky;
      assert.ok((fog.b * shade[2]) / (fog.r * shade[0]) > 0.95, `${name}'s underside is cool or grey`);
    }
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
