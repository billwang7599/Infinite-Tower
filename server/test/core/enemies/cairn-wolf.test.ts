/** The Cairn Wolf fought in each of the ways of playing in fixtures/styles.ts: reading it wins, mashing doesn't. */
import assert from "node:assert/strict";
import { before, describe, test } from "node:test";
import { Enemy } from "@infinite-tower/shared";
import { initPhysics } from "@infinite-tower/shared/fight";
import { ENEMIES } from "../../../src/core/enemies/index.js";
import { play, type Style } from "../../fixtures/styles.js";

before(() => initPhysics());

const SEEDS = Array.from({ length: 12 }, (_, i) => i + 1);
const WOLF = ENEMIES["cairn-wolf"].def, GREY = ENEMIES["grey-wolf"].def;
const wins = (style: Style) => SEEDS.map((seed) => play(WOLF, style, seed, { seconds: 60 })).filter((o) => o.won).length;

describe("the Cairn Wolf", () => {
  test("shows every leap for longer than the grey wolf does, and always as long", () => {
    const { pounce } = WOLF.attacks, seen: number[] = [];
    assert.ok(pounce!.windup > GREY.attacks.pounce!.windup && pounce!.lockAt >= GREY.attacks.pounce!.lockAt);
    let steps = 0;
    play(WOLF, "dodger", 1, { seconds: 30, onStep: (fight) => {
      if (fight.world.require(fight.enemies[0]!, Enemy).state === "pounceWindup") steps++;
      else if (steps > 0) { seen.push(steps / 60); steps = 0; }
    } });
    assert.ok(seen.length >= 2 && seen.every((s) => Math.abs(s - pounce!.windup) < 0.04), JSON.stringify(seen));
  });

  for (const style of ["blocker", "dodger", "meeter", "beginner"] as const) {
    test(`a ${style} beats it`, () => assert.ok(wins(style) >= SEEDS.length - 1));
  }

  test("a masher loses more often than not", () => assert.ok(wins("masher") <= SEEDS.length / 2));
});
