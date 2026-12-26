import assert from "node:assert/strict";
import { before, describe, test } from "node:test";
import {
  appliedStrength, Body, Enemy, guardRaiseTime, Health, IDLE_INPUT, perfectBlockTime, toSteps, WEAPONS,
  type EnemyId, type PlayerInputData,
} from "@infinite-tower/shared";
import { ENEMY_START, ENEMY_START_YAW, Fight, initPhysics, type FightEvent } from "@infinite-tower/shared/fight";
import { ENEMIES } from "../../../src/core/enemies/index.js";
import { armed, FULL, setupWith } from "../../fixtures/fight.js";
import { PLAYER_STATS } from "../../../src/core/content/player.js";

before(() => initPhysics());

const BEASTS = ["wild-boar", "grey-wolf"] as const;
const SEED = 1;
/** Steps the player's sword guard takes to come up, and its perfect window. */
const RAISE = toSteps(guardRaiseTime(WEAPONS.sword, appliedStrength(armed(), PLAYER_STATS.strength)));
const PERFECT = toSteps(perfectBlockTime(WEAPONS.sword));
/** How long (steps) to watch after the blow: past the recoil and the skid. */
const AFTER_STEPS = 90;

const fightWith = (id: EnemyId): Fight => {
  const def = ENEMIES[id].def;
  return new Fight({ ...setupWith(def), enemies: [{ def, at: ENEMY_START, yaw: ENEMY_START_YAW, seed: SEED }] });
};

/** One step, the player facing the beast and holding block when `block`; returns that step's events. */
function stepFacing(fight: Fight, block: boolean): FightEvent[] {
  const mine = fight.world.require(fight.players[0]!, Body).pos;
  const its = fight.world.require(fight.enemies[0]!, Body).pos;
  const d = Math.hypot(its.x - mine.x, its.z - mine.z) || 1;
  const input: PlayerInputData = { ...IDLE_INPUT, block, locked: 0, aimX: (its.x - mine.x) / d, aimZ: (its.z - mine.z) / d };
  fight.step([input]);
  return [...fight.events];
}

/** The step the beast's first blow reaches a player who just stands facing it. */
function firstBlowAt(id: EnemyId): number {
  const fight = fightWith(id);
  for (;;) {
    if (stepFacing(fight, false).some((e) => e.type === "hit")) return fight.steps;
    assert.ok(fight.steps < 2000, "the beast never struck");
  }
}

/** Plays up to the first blow, block held from step `press`; returns the block event and the fight. */
function blockFrom(id: EnemyId, press: number) {
  const fight = fightWith(id), blowAt = firstBlowAt(id);
  const events: FightEvent[] = [];
  while (fight.steps < blowAt) events.push(...stepFacing(fight, fight.steps + 1 >= press));
  const block = events.find((e) => e.type === "block");
  return { fight, block: block?.type === "block" ? block : undefined };
}

describe("a beast's blow can be perfect-blocked (agents' pick, as the plan says: any hit)", () => {
  for (const id of BEASTS) {
    test(`block pressed just before a ${id}'s blow lands: perfect, nothing taken, and it recoils`, () => {
      const blowAt = firstBlowAt(id);
      for (const press of [blowAt - RAISE - PERFECT + 1, blowAt - RAISE]) {
        const { fight, block } = blockFrom(id, press);
        assert.ok(block?.perfect, `${id}, pressed at ${press} for a blow at ${blowAt}: ${JSON.stringify(block)}`);
        assert.equal(fight.world.require(fight.players[0]!, Health).hp, FULL.hp, "no chip");
        assert.equal(fight.world.require(fight.enemies[0]!, Enemy).state, "staggered", "the beast recoils");
      }
    });

    test(`a perfect-blocked ${id} recoils where it met the player: it moves them no more than a held block does`, () => {
      const blowAt = firstBlowAt(id);
      const movedAfter = (press: number) => {
        const { fight } = blockFrom(id, press);
        const mine = fight.world.require(fight.players[0]!, Body).pos, start = { ...mine };
        for (let i = 0; i < AFTER_STEPS; i++) stepFacing(fight, false);
        return Math.hypot(mine.x - start.x, mine.z - start.z);
      };
      const perfect = movedAfter(blowAt - RAISE), held = movedAfter(blowAt - RAISE - PERFECT - 3);
      assert.ok(perfect <= held + 0.05, `perfect block: moved ${perfect.toFixed(2)} m; held: ${held.toFixed(2)} m`);
    });

    test(`pressed too early against a ${id}, it's only a held block`, () => {
      const blowAt = firstBlowAt(id);
      const { block } = blockFrom(id, blowAt - RAISE - PERFECT - 3);
      assert.ok(block && !block.perfect, `${JSON.stringify(block)}`);
    });
  }
});
