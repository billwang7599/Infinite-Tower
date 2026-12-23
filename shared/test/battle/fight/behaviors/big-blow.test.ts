import assert from "node:assert/strict";
import { before, test } from "node:test";
import { FIXED_DT, Health, Player, WeaponAttack, Wielder, type EnemyDef } from "@infinite-tower/shared";
import { Fight, initPhysics, WEAR } from "@infinite-tower/shared/fight";
import { ARENA, enemy, input, player, STATS, swings, SWORDSMAN } from "../fixtures.js";

before(() => initPhysics());

test("after its one big blow on a broken guard, a Kobold recovers and waits its cooldown: no swing chained straight on", () => {
  const def: EnemyDef = {
    ...SWORDSMAN, attacks: { weapon: swings({ minChain: 3, maxChain: 3, cooldown: 1.2, firstDelay: 0.5 }) },
  };
  const fight = new Fight({
    arena: ARENA, players: [player({ x: 0, y: 0.05, z: 0 }, { stats: { ...STATS, maxHp: 100_000 } as never })],
    enemies: [enemy(def, { x: 0, y: 0.05, z: 1.6 })],
  });
  const me = fight.players[0]!, it = fight.enemies[0]!;
  let blowAt = -1, nextStart = -1, wasSwinging = false, broke = false;
  for (let i = 0; i < 400 && nextStart < 0; i++) {
    // The guard breaks as its string is under way (its first swing winding up), mid-rally, its reply to come.
    if (!broke && fight.world.require(it, Wielder).swing) {
      fight.world.require(it, Health).wearDelay = 1;
      fight.world.require(it, WeaponAttack).rallyIn = 0.15;
      broke = true;
      Object.assign(fight.world.require(me, Health), { guardBroken: WEAR.breakTime, hitstun: WEAR.breakTime });
      fight.world.require(me, Player).action = "stagger";
    }
    fight.step([input({})]);
    if (blowAt < 0 && fight.events.some((e) => e.type === "hit" && e.target === me && e.blow)) blowAt = fight.steps;
    const swinging = fight.world.require(it, Wielder).swing !== null;
    if (blowAt > 0 && swinging && !wasSwinging && fight.steps > blowAt) nextStart = fight.steps;
    wasSwinging = swinging;
  }
  assert.ok(blowAt > 0, "it landed its big blow");
  assert.ok(nextStart < 0 || (nextStart - blowAt) * FIXED_DT >= 1.2, `next swing ${((nextStart - blowAt) * FIXED_DT).toFixed(2)} s after`);
});
