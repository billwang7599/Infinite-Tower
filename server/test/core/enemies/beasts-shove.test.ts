import assert from "node:assert/strict";
import { before, describe, test } from "node:test";
import { Body, FIXED_DT, Fighter, IDLE_INPUT, type EnemyId } from "@infinite-tower/shared";
import { ENEMY_START, ENEMY_START_YAW, Fight, initPhysics } from "@infinite-tower/shared/fight";
import { ENEMIES } from "../../../src/core/enemies/index.js";
import { setupWith } from "../../fixtures/fight.js";

before(() => initPhysics());

const STAND_TIME = 15;
/** About what a Kobold Swordsman moves a player who stands still for as long (its carry already stops at the body). */
const MOST_PUSHED_M = 0.5;

/**
 * Most a boar moves a player who holds block for as long: only its blocks' pushback now, as its guard-breaking lunges
 * stop at the staggered player (about 2.1 m; 3.8 m when they passed into them and the two eased apart).
 */
const MOST_PUSHED_BLOCKING_M = 2.2;

/** What standing still (holding block if `block`) against `id`, unhurt, for `STAND_TIME` did to a player. */
interface Stood {
  /** How far (m) they were moved. */
  moved: number;
  /** How long (s) their body and the enemy's overlapped (centres nearer than their radii, give or take a centimetre). */
  insideTime: number;
  /** How many of the enemy's blows reached them: hits and blocks, and of the blocks how many broke the guard. */
  hits: number; blocks: number; breaks: number;
}

/** Overlaps shallower than this (m) don't count: the bodies touching, give or take the physics' margin. */
const INSIDE_SLACK_M = 0.01;

function stand(id: EnemyId, seed: number, block = false): Stood {
  const def = ENEMIES[id].def, setup = setupWith(def);
  const fight = new Fight({
    ...setup,
    players: setup.players.map((p) => ({ ...p, invulnerable: true })),
    enemies: [{ def, at: ENEMY_START, yaw: ENEMY_START_YAW, seed }],
  });
  const player = fight.players[0]!, enemy = fight.enemies[0]!;
  const mine = fight.world.require(player, Body).pos, start = { ...mine };
  const touching = fight.world.require(player, Fighter).radius + fight.world.require(enemy, Fighter).radius;
  let insideTime = 0, hits = 0, blocks = 0, breaks = 0;
  for (let i = 0; i < STAND_TIME / FIXED_DT; i++) {
    const its = fight.world.require(enemy, Body).pos;
    const d = Math.hypot(its.x - mine.x, its.z - mine.z) || 1;
    fight.step([block ? { ...IDLE_INPUT, block, locked: 0, aimX: (its.x - mine.x) / d, aimZ: (its.z - mine.z) / d } : IDLE_INPUT]);
    if (Math.hypot(its.x - mine.x, its.z - mine.z) < touching - INSIDE_SLACK_M) insideTime += FIXED_DT;
    for (const event of fight.events) {
      if (event.type === "hit" && event.target === player) hits++;
      if (event.type === "block" && event.target === player) { blocks++; if (event.broken) breaks++; }
    }
  }
  return { moved: Math.hypot(mine.x - start.x, mine.z - start.z), insideTime, hits, blocks, breaks };
}

const pushedBy = (id: EnemyId, seed: number, block = false): number => stand(id, seed, block).moved;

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

  test("a boar breaking a held guard stops at the staggered player: never inside them", () => {
    for (const seed of [1, 2, 3]) {
      const stood = stand("wild-boar", seed, true);
      assert.ok(stood.breaks > 0, `seed ${seed}: the guard broke`);
      assert.equal(stood.insideTime, 0, `seed ${seed}: inside the boar for ${stood.insideTime.toFixed(2)} s`);
    }
  });

  for (const id of ["grey-wolf", "kobold-swordsman"] as const) {
    test(`holding block against a ${id}, the player is never inside it`, () => {
      for (const seed of [1, 2, 3]) {
        const stood = stand(id, seed, true);
        assert.equal(stood.insideTime, 0, `seed ${seed}: inside it for ${stood.insideTime.toFixed(2)} s`);
      }
    });
  }

  for (const id of ["wild-boar", "grey-wolf"] as const) {
    test(`stopping short costs the ${id} no blow: as many reach a blocking player as a standing one`, () => {
      for (const seed of [1, 2, 3]) {
        const standing = stand(id, seed), blocking = stand(id, seed, true);
        assert.equal(blocking.hits + blocking.blocks, standing.hits, `seed ${seed}`);
      }
    });
  }
});
