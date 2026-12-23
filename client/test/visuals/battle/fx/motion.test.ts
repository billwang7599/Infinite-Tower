import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { cardAlpha, cardSizeM, fanOut, stepCard, type CardMotion } from "../../../../src/visuals/battle/fx/motion.js";

const card = (over: Partial<CardMotion> = {}): CardMotion => ({
  pos: { x: 0, y: 1, z: 0 }, vel: { x: 0, y: 0, z: 0 }, gravityMps2: 0, ageS: 0, lifeS: 0.5, delayS: 0,
  fromM: 0.2, toM: 1, alpha: 1, home: null, start: null, floorY: null, ...over,
});

describe("a card's life", () => {
  test("grows from its first size to its last, and fades to nothing at its end", () => {
    const c = card();
    assert.equal(cardSizeM(c), 0.2);
    assert.equal(cardAlpha(c), 1);
    while (stepCard(c, 1 / 60));
    assert.ok(Math.abs(cardSizeM(c) - 1) < 1e-9);
    assert.equal(cardAlpha(c), 0);
  });

  test("it's over once its life is", () => {
    const c = card({ lifeS: 0.1 });
    let frames = 0;
    while (stepCard(c, 1 / 60)) frames++;
    assert.ok(frames >= 5 && frames <= 6, `${frames}`);
  });

  test("waits its delay unseen", () => {
    const c = card({ delayS: 0.2, ageS: -1 });
    stepCard(c, 0.1);
    assert.equal(cardAlpha(c), 0);
    stepCard(c, 0.15);
    stepCard(c, 0.01);
    assert.ok(cardAlpha(c) > 0);
  });

  test("falls, and stops on its floor", () => {
    const c = card({ vel: { x: 1, y: 0, z: 0 }, gravityMps2: -9, floorY: 0.5, lifeS: 2 });
    for (let i = 0; i < 60; i++) stepCard(c, 1 / 60);
    assert.equal(c.pos.y, 0.5);
    assert.ok(c.pos.x > 0);
  });

  test("a homing mote lands on its taker as it ends", () => {
    const home = { x: 3, y: 1.2, z: -2 }, c = card({ home, start: { x: 0, y: 1, z: 0 }, lifeS: 0.6 });
    let last = { ...c.pos };
    while (stepCard(c, 1 / 120)) last = { ...c.pos };
    assert.ok(Math.hypot(last.x - home.x, last.y - home.y, last.z - home.z) < 0.1);
  });

  test("directions fan out round, unit and tipped up", () => {
    let seed = 1;
    const dirs = fanOut(8, () => (seed = (seed * 16807) % 2147483647) / 2147483647, null);
    assert.equal(dirs.length, 8);
    for (const d of dirs) {
      assert.ok(Math.abs(Math.hypot(d.x, d.y, d.z) - 1) < 1e-9);
      assert.ok(d.y > 0);
    }
  });
});
