import assert from "node:assert/strict";
import { before, describe, test } from "node:test";
import { Body, FIXED_DT, IDLE_INPUT, PLAYER, type EnemyId, type PlayerInputData } from "@infinite-tower/shared";
import { Fight, initPhysics } from "@infinite-tower/shared/fight";
import { ENEMIES } from "../../../src/core/enemies/index.js";
import { setupWith } from "../../fixtures/fight.js";

before(() => initPhysics());

/** Overlap (m) still counted as touching: the physics' skin, give or take rounding. */
const TOLERANCE_M = 0.03;
/** How far ahead (m, centre to centre) the foe stands: well inside one dodge's reach. */
const AHEAD_M = 2;
const DODGE_WATCH_TIME = 1;

interface Run { deepest: number; endGap: number; touch: number; moved: number }

/**
 * A player dodges along `dir` from beside the foe `id` standing still (rooted, harmless), `AHEAD_M` ahead along
 * z and `sideM` across; returns the deepest the two bodies overlapped, their gap at the end, and how far it went.
 */
function dodgeAt(id: EnemyId, dir: { x: number; z: number }, sideM = 0): Run {
  const def = { ...ENEMIES[id].def, walkSpeed: 0, turnRate: 0, attacks: {} };
  const playerAt = { x: 0, y: 0.05, z: 0 }, enemyAt = { x: sideM, y: 0.05, z: AHEAD_M };
  const fight = new Fight(setupWith(def, enemyAt, playerAt));
  const mine = fight.world.require(fight.players[0]!, Body).pos, its = fight.world.require(fight.enemies[0]!, Body).pos;
  const look: PlayerInputData = { ...IDLE_INPUT, locked: 0, aimX: 0, aimZ: 1 };
  for (let i = 0; i < 0.2 / FIXED_DT; i++) fight.step([look]);
  const start = { ...mine }, touch = PLAYER.radius + def.radius;
  let deepest = 0;
  for (let i = 0; i < DODGE_WATCH_TIME / FIXED_DT; i++) {
    fight.step([{ ...look, moveX: dir.x, moveZ: dir.z, dodge: i === 0 }]);
    deepest = Math.max(deepest, touch - Math.hypot(its.x - mine.x, its.z - mine.z));
  }
  return {
    deepest, touch, endGap: Math.hypot(its.x - mine.x, its.z - mine.z),
    moved: Math.hypot(mine.x - start.x, mine.z - start.z),
  };
}

describe("a dodge stops at a foe's body (agents' pick: no dodging through a foe)", () => {
  for (const id of ["kobold-swordsman", "wild-boar", "grey-wolf"] as const) {
    test(`a forward dodge at a standing ${id} ends beside it, never inside`, () => {
      const run = dodgeAt(id, { x: 0, z: 1 });
      assert.ok(run.deepest < TOLERANCE_M, `overlapped ${run.deepest.toFixed(3)} m at the deepest`);
      assert.ok(run.endGap < run.touch + 0.1, `came up to its body (gap ${run.endGap.toFixed(3)}, touch ${run.touch})`);
    });
  }

  test("a dodge glancing a foe's side slides round it rather than through it", () => {
    const run = dodgeAt("kobold-swordsman", { x: 0, z: 1 }, 0.6);
    assert.ok(run.deepest < TOLERANCE_M, `overlapped ${run.deepest.toFixed(3)} m at the deepest`);
  });

  test("a dodge sideways past a foe ahead goes its full way", () => {
    const free = dodgeAt("kobold-swordsman", { x: 1, z: 0 }, 12).moved;
    const past = dodgeAt("kobold-swordsman", { x: 1, z: 0 }).moved;
    assert.ok(Math.abs(past - free) < 0.01, `went ${past.toFixed(3)} m beside it, ${free.toFixed(3)} m alone`);
  });
});
