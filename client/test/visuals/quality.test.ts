import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  AutoQuality, AUTO_STEP, Quality, byTier, parseQualityParam, startTier, stepDown, type QualityTier,
} from "../../src/visuals/quality.js";

/** Feeds `seconds` of frames, each `ms` long, and returns the tier after. */
function run(auto: AutoQuality, ms: number, seconds: number): QualityTier {
  for (let t = 0; t < seconds * 1000; t += ms) auto.frame(ms);
  return auto.tier;
}

describe("quality tiers", () => {
  test("step down one at a time and stop at low", () => {
    assert.equal(stepDown("ultra"), "high");
    assert.equal(stepDown("high"), "medium");
    assert.equal(stepDown("medium"), "low");
    assert.equal(stepDown("low"), "low");
  });

  test("byTier picks the tier's entry", () => {
    const table = { low: 0, medium: 1, high: 2, ultra: 3 };
    assert.equal(byTier(table, "medium"), 1);
    assert.equal(byTier(table, "ultra"), 3);
  });

  test("?quality= takes a tier, anything else is ignored", () => {
    assert.equal(parseQualityParam("?quality=ultra"), "ultra");
    assert.equal(parseQualityParam("?debug&quality=low"), "low");
    assert.equal(parseQualityParam("?quality=auto"), null);
    assert.equal(parseQualityParam("?quality=max"), null);
    assert.equal(parseQualityParam(""), null);
  });

  test("auto starts at high on a desktop, lower on small or mobile machines, never ultra", () => {
    assert.equal(startTier({ cores: 10, mobile: false }), "high");
    assert.equal(startTier({ cores: 4, mobile: false }), "medium");
    assert.equal(startTier({ cores: 12, mobile: true }), "medium");
    assert.equal(startTier({ cores: 2, mobile: false }), "low");
    assert.equal(startTier({ cores: undefined, mobile: false }), "high");
  });
});

describe("AutoQuality", () => {
  test("keeps its tier while frames are on time", () => {
    const auto = new AutoQuality("high");
    assert.equal(run(auto, 16.7, 30), "high");
  });

  test("steps down when frames stay long", () => {
    const auto = new AutoQuality("high");
    assert.equal(run(auto, 30, AUTO_STEP.warmupTime + AUTO_STEP.windowTime + 0.5), "medium");
  });

  test("a short burst of long frames doesn't step down", () => {
    const auto = new AutoQuality("high");
    run(auto, 16.7, AUTO_STEP.warmupTime + 0.5);
    run(auto, 40, 0.5);
    assert.equal(run(auto, 16.7, 10), "high");
  });

  test("hitches (a load, a hidden tab) are left out of the average", () => {
    const auto = new AutoQuality("high");
    for (let i = 0; i < 40; i++) {
      auto.frame(16.7 * 20);
      run(auto, 16.7, 0.5);
    }
    assert.equal(auto.tier, "high");
  });

  test("waits after a step before judging again, so one slow patch costs one tier", () => {
    const auto = new AutoQuality("high");
    run(auto, 30, AUTO_STEP.warmupTime + AUTO_STEP.windowTime + 0.1);
    assert.equal(auto.tier, "medium");
    // The new tier's frames are judged only after the settle time.
    run(auto, 30, AUTO_STEP.warmupTime - 0.2);
    assert.equal(auto.tier, "medium");
  });

  test("never steps back up, so it can't flap", () => {
    const auto = new AutoQuality("high");
    run(auto, 30, 10);
    const dropped = auto.tier;
    assert.notEqual(dropped, "high");
    assert.equal(run(auto, 5, 60), dropped);
  });

  test("bottoms out at low", () => {
    const auto = new AutoQuality("high");
    assert.equal(run(auto, 50, 60), "low");
  });
});

describe("Quality", () => {
  test("a chosen tier wins over auto, and the dev override wins over both", () => {
    const q = new Quality({ start: "high" });
    assert.equal(q.tier(), "high");
    q.choose("low");
    assert.equal(q.tier(), "low");
    const dev = new Quality({ start: "high", override: "ultra" });
    dev.choose("low");
    assert.equal(dev.tier(), "ultra");
  });

  test("tells listeners only on a real change", () => {
    const q = new Quality({ start: "high" });
    const heard: QualityTier[] = [];
    const off = q.onChange((tier) => heard.push(tier));
    q.choose("auto");
    q.choose("medium");
    q.choose("medium");
    q.choose("auto");
    off();
    q.choose("low");
    assert.deepEqual(heard, ["medium", "high"]);
  });

  test("auto's step down reaches listeners; a chosen tier ignores frame times", () => {
    const q = new Quality({ start: "high" });
    const heard: QualityTier[] = [];
    q.onChange((tier) => heard.push(tier));
    for (let i = 0; i < 200; i++) q.frame(30);
    assert.deepEqual(heard, ["medium"]);
    const fixed = new Quality({ start: "high" });
    fixed.choose("ultra");
    for (let i = 0; i < 1000; i++) fixed.frame(60);
    assert.equal(fixed.tier(), "ultra");
  });
});
