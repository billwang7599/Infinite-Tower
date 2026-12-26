import assert from "node:assert/strict";
import { before, describe, test } from "node:test";
import { Body, Enemy, FIXED_DT, Health, IDLE_INPUT } from "@infinite-tower/shared";
import { initPhysics } from "@infinite-tower/shared/fight";
import { ENEMIES } from "../../../src/core/enemies/index.js";
import { fightWith } from "../../fixtures/fight.js";

before(() => initPhysics());

const PALE = ENEMIES["pale-lurker"].def, BOG = ENEMIES["bog-lurker"].def;
/** An unhurried reaction (s), with time left over to move. */
const READABLE_TIME = 0.75;

/** What it begins over a while against someone who never swings: standing before it, or walking round it. */
function begun(seed: number, circling: boolean, seconds = 25): { slams: number; spins: number } {
  const fight = fightWith(PALE, seed), w = fight.world, me = fight.players[0]!, foe = fight.enemies[0]!;
  const count = { slams: 0, spins: 0 };
  for (let n = 0, last = ""; n < seconds / FIXED_DT; n++) {
    const health = w.require(me, Health), at = w.require(me, Body).pos, it = w.require(foe, Body).pos, { state } = w.require(foe, Enemy);
    health.hp = health.max;
    const dx = it.x - at.x, dz = it.z - at.z, d = Math.hypot(dx, dz) || 1, near = d < 2.1;
    const [x, z] = d > 4 || !circling ? [dx, dz] : near ? [-dz, dx] : [dx - dz, dz + dx], l = Math.hypot(x, z) || 1;
    fight.step([{ ...IDLE_INPUT, locked: 0, aimX: dx / d, aimZ: dz / d, moveX: near && !circling ? 0 : x / l, moveZ: near && !circling ? 0 : z / l }]);
    if (state !== last && state === "slamWindup") count.slams++;
    if (state !== last && state === "sweepWindup") count.spins++;
    last = state;
  }
  return count;
}

describe("the pale lurker", () => {
  test("slams whoever stands before it, and spins at whoever walks round it", () => {
    for (const seed of [1, 2, 3]) {
      const front = begun(seed, false), round = begun(seed, true);
      assert.ok(front.slams > 3 && front.spins === 0, JSON.stringify(front));
      assert.ok(round.spins > round.slams, JSON.stringify(round));
    }
  });

  test("shows each blow long enough to be read, its spin longer than the bog lurker's, and hits for less", () => {
    const { slam } = PALE.attacks, bog = BOG.attacks.slam!;
    assert.ok(slam!.windup >= READABLE_TIME && slam!.sweep.windup >= READABLE_TIME && slam!.danger!.windup >= slam!.windup * 1.5);
    assert.ok(slam!.sweep.windup > bog.sweep.windup && slam!.damage < bog.damage);
  });
});
