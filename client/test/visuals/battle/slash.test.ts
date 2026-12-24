import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { NullEngine, Scene, StandardMaterial } from "@babylonjs/core";
import {
  bladeBetween, buildSlash, newTrail, placeSlash, sampleTrail, TRAIL_ACROSS, TRAIL_SHAPES, TRAIL_TIME, TRAIL_WHOLE_BAND_M, trailBandShare, trailFade, trailKindOf,
  trailWidthShare,
} from "../../../src/visuals/battle/slash.js";

const edge = (x: number) => ({ base: { x, y: 0, z: 0 }, tip: { x, y: 1, z: 0 } });
const FRAME = 1 / 60;

describe("a swing's trail", () => {
  test("keeps where the blade was over the last moment, newest last", () => {
    const trail = newTrail(), { samples } = trail;
    for (let i = 0; i < 60; i++) sampleTrail(trail, i * FRAME, edge(i), 1);
    const now = 59 * FRAME;
    assert.equal(samples.at(-1)!.base.x, 59);
    assert.ok(samples.every((s) => now - s.time <= TRAIL_TIME + 1e-9));
    assert.ok(now - samples[0]!.time > TRAIL_TIME - 2 * FRAME, "as far back as it goes");
  });

  test("fades from the newest to nothing at its end", () => {
    const shares = [0, 0.25, 0.5, 0.75, 1].map(trailFade);
    assert.deepEqual(shares, [...shares].sort((a, b) => b - a));
    assert.equal(shares[0], 1);
    assert.equal(shares.at(-1), 0);
  });

  test("with no swing it adds nothing and the rest fades away", () => {
    const trail = newTrail(), { samples } = trail;
    for (let i = 0; i < 5; i++) sampleTrail(trail, i * FRAME, edge(i), 1);
    sampleTrail(trail, 5 * FRAME, null, 1);
    assert.equal(samples.length, 5);
    sampleTrail(trail, 4 * FRAME + TRAIL_TIME + FRAME, null, 1);
    assert.equal(samples.length, 0);
  });

  test("a new swing starts its own trail, not joined to the last", () => {
    const trail = newTrail(), { samples } = trail;
    for (let i = 0; i < 5; i++) sampleTrail(trail, i * FRAME, edge(i), 1);
    sampleTrail(trail, 5 * FRAME, null, 1);
    sampleTrail(trail, 6 * FRAME, edge(100), 1);
    assert.deepEqual(samples.map((s) => s.base.x), [100]);
  });
});

describe("a trail's shape", () => {
  test("tapers from its newest to a point at its end", () => {
    assert.equal(trailWidthShare(0), 1);
    assert.equal(trailWidthShare(1), 0);
    assert.ok(trailWidthShare(0.3) > trailWidthShare(0.6));
  });

  test("a heavy is wider and hotter, a stab a thin lance", () => {
    const { light, heavy, stab } = TRAIL_SHAPES;
    assert.ok(heavy.bandM > light.bandM && heavy.heat > light.heat && heavy.alpha > light.alpha);
    assert.ok(stab.bandM < light.bandM / 2);
    assert.equal(trailKindOf({ attack: "heavy", way: "lr" }), "heavy");
    assert.equal(trailKindOf({ attack: "light", way: "stab" }), "stab");
    assert.equal(trailKindOf(null), "light");
  });

  test("is a streak near the tip, with nothing at either edge, never a plate the blade's length", () => {
    assert.equal(TRAIL_ACROSS[0]!.alpha, 0);
    assert.equal(TRAIL_ACROSS.at(-1)!.alpha, 0);
    for (const { bandM } of Object.values(TRAIL_SHAPES)) assert.ok(bandM < 0.5);
  });

  test("near the eye its band narrows, so it's never wider in the view than further off", () => {
    assert.equal(trailBandShare(TRAIL_WHOLE_BAND_M + 1), 1);
    const inView = (m: number) => trailBandShare(m) / m;
    for (const m of [1, 2, 3, 4]) assert.ok(inView(m) <= inView(TRAIL_WHOLE_BAND_M) + 1e-9, `${m} m off`);
  });

  const turned = (rad: number, time: number) => ({
    time, alpha: 1, base: { x: 0, y: 1, z: 0 }, tip: { x: Math.cos(rad), y: 1, z: Math.sin(rad) },
  });

  test("between two far samples the tip goes round its hilt, not straight across", () => {
    const { tip } = bladeBetween(turned(0, 0), turned(2, 1), 0.5);
    assert.ok(Math.abs(Math.hypot(tip.x, tip.z) - 1) < 1e-9, `${Math.hypot(tip.x, tip.z)} m from the hilt`);
    assert.ok(Math.abs(Math.atan2(tip.z, tip.x) - 1) < 1e-9);
  });

  function drawn(perSec: number, letGo: boolean) {
    const scene = new Scene(new NullEngine()), slash = buildSlash(scene, "1", new StandardMaterial("fx", scene));
    for (let i = 0; i <= Math.round(0.1 * perSec); i++) {
      const { base, tip } = turned((i / perSec / 0.1) * 2.5, 0);
      placeSlash(slash, 1, { base, tip }, 1 / perSec, "light");
    }
    if (letGo) placeSlash(slash, null, null, 1 / 240, "light");
    return slash;
  }

  test("at 20 or 240 frames a second it hugs the same arc", () => {
    for (const perSec of [20, 240]) {
      const { positions } = drawn(perSec, false), { bandM } = TRAIL_SHAPES.light;
      for (let v = 0; v < positions.length; v += 3) {
        const r = Math.hypot(positions[v]!, positions[v + 2]!);
        assert.ok(r > 1 - bandM - 1e-3 && r < 1 + 0.2 * bandM, `${perSec} fps: ${r} m from the hilt`);
      }
    }
  });

  test("let go of by the blade, its front end is soft, not a cut edge", () => {
    const row = TRAIL_ACROSS.length, bright = (c: Float32Array, r: number) =>
      Math.max(...Array.from({ length: row }, (_, l) => c[(r * row + l) * 4 + 3]!));
    assert.ok(bright(drawn(60, false).colors, 0) > 0.5);
    const { colors } = drawn(60, true);
    assert.ok(bright(colors, 0) < 0.02);
    assert.ok(bright(colors, 10) > bright(colors, 0));
  });
});
