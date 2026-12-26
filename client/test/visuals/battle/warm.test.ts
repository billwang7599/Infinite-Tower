import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { ShaderWarmer, type Warmable } from "../../../src/visuals/battle/warm.js";

/** A part whose shaders take `costMs` to compile the first time it's asked, and are ready after `asksToReady` asks. */
function part(clock: { ms: number }, costMs = 50, asksToReady = 1): Warmable & { asks: number } {
  return {
    asks: 0,
    isReady() {
      if (this.asks++ === 0) clock.ms += costMs;
      return this.asks >= asksToReady;
    },
  };
}

describe("readying the arena's shaders a few a frame, under the black", () => {
  test("each frame stops once its time budget is spent, and the next carries on", () => {
    const clock = { ms: 0 }, parts = Array.from({ length: 6 }, () => part(clock));
    const warmer = new ShaderWarmer(() => clock.ms);
    warmer.reset(parts);
    assert.equal(warmer.step(80), false);
    assert.deepEqual(parts.map((p) => p.asks), [1, 1, 0, 0, 0, 0]);
    assert.equal(warmer.step(80), false);
    assert.equal(warmer.step(80), true);
    assert.ok(parts.every((p) => p.asks >= 1));
  });

  test("a frame always readies at least one part, even over budget", () => {
    const clock = { ms: 0 }, parts = [part(clock, 500), part(clock, 500)];
    const warmer = new ShaderWarmer(() => clock.ms);
    warmer.reset(parts);
    assert.equal(warmer.step(10), false);
    assert.equal(warmer.step(10), true);
  });

  test("a part not ready yet (compiling in parallel, or a texture loading) is asked again until it is", () => {
    const clock = { ms: 0 }, slow = part(clock, 5, 3);
    const warmer = new ShaderWarmer(() => clock.ms);
    warmer.reset([slow, part(clock, 5)]);
    assert.equal(warmer.step(100), false);
    assert.equal(warmer.step(100), false);
    assert.equal(warmer.step(100), true);
    assert.equal(slow.asks, 3);
  });

  test("already compiled (a later fight), it's done in one frame", () => {
    const clock = { ms: 0 }, parts = Array.from({ length: 40 }, () => part(clock, 0));
    const warmer = new ShaderWarmer(() => clock.ms);
    warmer.reset(parts);
    assert.equal(warmer.step(30), true);
  });

  test("a new fight starts it over", () => {
    const clock = { ms: 0 }, warmer = new ShaderWarmer(() => clock.ms);
    warmer.reset([part(clock, 0)]);
    assert.equal(warmer.step(30), true);
    const next = part(clock, 0, 2);
    warmer.reset([next]);
    assert.equal(warmer.done, false);
    assert.equal(warmer.step(30), false);
    assert.equal(warmer.step(30), true);
  });
});
