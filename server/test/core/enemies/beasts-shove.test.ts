import assert from "node:assert/strict";
import { before, describe, test } from "node:test";
import { Body, FIXED_DT, IDLE_INPUT, type EnemyId } from "@infinite-tower/shared";
import { ENEMY_START, ENEMY_START_YAW, Fight, initPhysics } from "@infinite-tower/shared/fight";
import { ENEMIES } from "../../../src/core/enemies/index.js";
import { setupWith } from "../../fixtures/fight.js";

before(() => initPhysics());

const STAND_TIME = 15;
/** About what a Kobold Swordsman moves a player who stands still for as long (its carry already stops at the body). */
const MOST_PUSHED_M = 0.5;

/**
 * Most a boar moves a player who holds block for as long: its guard-breaking lunges pass into the staggered player,
 * and the two then ease apart sharing the way, so less than the 5.5 m of popping the player out alone.
 */
const MOST_PUSHED_BLOCKING_M = 4.5;

/** How far (m) `id` moves a player who stands still (holding block if `block`), unhurt, for `STAND_TIME`. */
function pushedBy(id: EnemyId, seed: number, block = false): number {
  const def = ENEMIES[id].def, setup = setupWith(def);
  const fight = new Fight({
    ...setup,
    players: setup.players.map((p) => ({ ...p, invulnerable: true })),
    enemies: [{ def, at: ENEMY_START, yaw: ENEMY_START_YAW, seed }],
  });
  const mine = fight.world.require(fight.players[0]!, Body).pos, start = { ...mine };
  for (let i = 0; i < STAND_TIME / FIXED_DT; i++) {
    const its = fight.world.require(fight.enemies[0]!, Body).pos;
    const d = Math.hypot(its.x - mine.x, its.z - mine.z) || 1;
    fight.step([block ? { ...IDLE_INPUT, block, locked: 0, aimX: (its.x - mine.x) / d, aimZ: (its.z - mine.z) / d } : IDLE_INPUT]);
  }
  return Math.hypot(mine.x - start.x, mine.z - start.z);
}

describe("a beast's rush stops at the body it meets (agents' pick: no walking a foe into the wall)", () => {
  for (const id of ["wild-boar", "grey-wolf"] as const) {
    test(`the ${id} doesn't shove a player who stands still across the arena`, () => {
      for (const seed of [1, 2, 3]) {
        const moved = pushedBy(id, seed);
        assert.ok(moved < MOST_PUSHED_M, `seed ${seed}: pushed ${moved.toFixed(2)} m`);
      }
    });
  }

  test("a boar breaking a held guard doesn't pop the player out of it across the arena", () => {
    for (const seed of [1, 2, 3]) {
      const moved = pushedBy("wild-boar", seed, true);
      assert.ok(moved < MOST_PUSHED_BLOCKING_M, `seed ${seed}: pushed ${moved.toFixed(2)} m`);
    }
  });
});
