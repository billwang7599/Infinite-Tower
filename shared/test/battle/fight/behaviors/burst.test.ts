import assert from "node:assert/strict";
import { before, describe, test } from "node:test";
import { CHAIN, FIXED_DT, PLAYER, Wielder, type EnemyDef, type PlayerInputData } from "@infinite-tower/shared";
import { Fight, initPhysics } from "@infinite-tower/shared/fight";
import { ARENA, bodyOf, enemy, flatDist, IDLE, input, player, SWORDSMAN, swings } from "../fixtures.js";

before(() => initPhysics());

const CHASER: EnemyDef = {
  ...SWORDSMAN, walkSpeed: 2.6,
  attacks: { weapon: swings({ triggerDist: 2.6, burst: { minM: 3, maxM: 6.5, awaySpeed: 1.5 } }) },
};

function chase(def: EnemyDef, next: PlayerInputData, seconds = 1.2) {
  const fight = new Fight({
    arena: ARENA, players: [player({ x: 0, y: 0.05, z: -1.5 })], enemies: [enemy(def, { x: 0, y: 0.05, z: 2 })],
  });
  const foe = fight.enemies[0]!, me = fight.players[0]!;
  let burst: { kind: string; liveAt: number } | null = null, closest = Infinity;
  for (let i = 0; i < seconds / FIXED_DT; i++) {
    fight.step([next]);
    const swing = fight.world.require(foe, Wielder).swing;
    if (swing?.burst && !burst) burst = { kind: swing.burst.kind, liveAt: swing.liveAt };
    closest = Math.min(closest, flatDist(bodyOf(fight, me).pos, bodyOf(fight, foe).pos));
  }
  return { burst, closest };
}

const BACK_OFF = input({ moveZ: -1 });

describe("the Kobold Swordsman's chase burst", () => {
  test("a target backing off out of reach is run down in a running strike, with a long readable wind-up", () => {
    const { burst } = chase(CHASER, BACK_OFF);
    assert.equal(burst?.kind, "run");
    assert.ok(burst!.liveAt * FIXED_DT >= Math.max(CHAIN.minWindupTime, 0.6), `${burst!.liveAt * FIXED_DT} s`);
  });

  test("it never runs into the target's body", () => {
    const { closest } = chase(CHASER, BACK_OFF, 2.5);
    assert.ok(closest >= PLAYER.radius + CHASER.radius - 0.02, `${closest} m`);
  });

  test("a target standing still, or one it has no burst for, isn't chased", () => {
    assert.equal(chase(CHASER, IDLE).burst, null);
    assert.equal(chase(SWORDSMAN, BACK_OFF).burst, null);
  });
});
