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

/** How far (m) `id` moves a player who stands still, unhurt, for `STAND_TIME`. */
function pushedBy(id: EnemyId, seed: number): number {
  const def = ENEMIES[id].def, setup = setupWith(def);
  const fight = new Fight({
    ...setup,
    players: setup.players.map((p) => ({ ...p, invulnerable: true })),
    enemies: [{ def, at: ENEMY_START, yaw: ENEMY_START_YAW, seed }],
  });
  const mine = fight.world.require(fight.players[0]!, Body).pos, start = { ...mine };
  for (let i = 0; i < STAND_TIME / FIXED_DT; i++) fight.step([IDLE_INPUT]);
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
});
