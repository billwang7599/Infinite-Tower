/**
 * How the first beasts read a string of swings (shared behaviors/wary.ts): the boar bristles, the wolf springs back.
 * Driven by the ways of playing in fixtures/styles.ts, watched step by step.
 */
import assert from "node:assert/strict";
import { before, describe, test } from "node:test";
import { Enemy, LungeAttack, PounceAttack, Wielder } from "@infinite-tower/shared";
import { initPhysics, type Fight } from "@infinite-tower/shared/fight";
import { ENEMIES } from "../../../src/core/enemies/index.js";
import { play, type Style } from "../../fixtures/styles.js";

before(() => initPhysics());

const SEEDS = Array.from({ length: 10 }, (_, i) => i + 1);
const BOAR = ENEMIES["wild-boar"].def, WOLF = ENEMIES["grey-wolf"].def;

/** What the boar did over a fight: swings seen when it first bristled, glances (light or heavy), heavies that landed. */
function watchBoar(style: Style, seed: number) {
  const seen = { bristledAfter: 0, glanced: 0, glancedHeavy: 0, staggeredBristled: 0 };
  play(BOAR, style, seed, {
    seconds: 30,
    onStep: (fight: Fight) => {
      const it = fight.enemies[0]!, me = fight.players[0]!, lunge = fight.world.require(it, LungeAttack);
      if (lunge.wary >= 0 && seen.bristledAfter === 0) seen.bristledAfter = lunge.seen;
      for (const ev of fight.events) {
        if (ev.type !== "block" || !ev.perfect || ev.by !== me || ev.target !== it) continue;
        seen.glanced++;
        if (fight.world.require(me, Wielder).swing?.attack === "heavy") seen.glancedHeavy++;
      }
      if (fight.world.require(it, Enemy).state === "staggered" && lunge.wary >= 0) seen.staggeredBristled++;
    },
  });
  return seen;
}

describe("the Wild Boar bristles at a string of swings", () => {
  test("a masher's string makes it bristle, never before the third swing, and its lights glance off its tusks", () => {
    const runs = SEEDS.map((seed) => watchBoar("masher", seed));
    for (const r of runs) assert.ok(r.bristledAfter === 0 || r.bristledAfter >= BOAR.attacks.lunge!.bristle!.after);
    assert.ok(runs.filter((r) => r.bristledAfter > 0).length >= SEEDS.length * 0.8, "it reads most mashers");
    assert.ok(runs.every((r) => r.glanced > 0), "lights glance off it");
  });

  test("bristled it can't be staggered", () => {
    for (const seed of SEEDS) assert.equal(watchBoar("masher", seed).staggeredBristled, 0, `seed ${seed}`);
  });

  test("a player who hits twice and steps back, or meets its lunges, is never read", () => {
    for (const style of ["blocker", "meeter"] as const) {
      for (const seed of SEEDS) assert.equal(watchBoar(style, seed).glanced, 0, `${style}, seed ${seed}`);
    }
  });
});

/** How the wolf's recoveries ended: in full, or cut short by springing back from a cut. */
function watchWolf(style: Style, seed: number) {
  const seen = { full: 0, sprang: 0 };
  let last = "";
  play(WOLF, style, seed, {
    seconds: 30,
    onStep: (fight: Fight) => {
      const enemy = fight.world.require(fight.enemies[0]!, Enemy);
      if (enemy.state === "pounceHop" && last === "pounceRecover") {
        if (fight.world.require(fight.enemies[0]!, PounceAttack).wary >= 0) seen.sprang++;
        else seen.full++;
      }
      last = enemy.state;
    },
  });
  return seen;
}

describe("the Grey Wolf springs back from a string of swings", () => {
  test("wary of a masher, it springs back out of its cuts in its recovery", () => {
    const runs = SEEDS.map((seed) => watchWolf("masher", seed));
    assert.ok(runs.filter((r) => r.sprang > 0).length >= SEEDS.length * 0.6, JSON.stringify(runs));
  });

  test("a player who blocks and hits back gets its whole recovery", () => {
    for (const seed of SEEDS) assert.equal(watchWolf("blocker", seed).sprang, 0, `seed ${seed}`);
  });
});
