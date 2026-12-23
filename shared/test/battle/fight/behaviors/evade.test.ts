import assert from "node:assert/strict";
import { before, describe, test } from "node:test";
import { Enemy, toSteps, Wielder, type EnemyDef, type SidestepDef } from "@infinite-tower/shared";
import { Fight, initPhysics, type FightEvent } from "@infinite-tower/shared/fight";
import { ARENA, enemy, GUARDIAN, input, player } from "../fixtures.js";

before(() => initPhysics());

const STEP: SidestepDef = { chance: 0, reactTime: 0.25, leadTime: 0.1, speed: 8, stepTime: 0.3 };
const dodger = (chance: number, reactTime = 0.25): EnemyDef => ({
  ...GUARDIAN, maxHp: 10_000, sidestep: { ...STEP, danger: { chance, reactTime } },
});
const PRESS = 5;

/** A player charging a heavy at it, held `hold` steps past the press. */
/** `hold`: steps held past full charge (0: let go the moment it's charged). */
function charged(def: EnemyDef, hold = 0): { events: FightEvent[]; steppedAt: number; chargedFrom: number } {
  const fight = new Fight({ arena: ARENA, players: [player({ x: 0, y: 0.05, z: 0 })], enemies: [enemy(def, { x: 0, y: 0.05, z: 1.6 })] });
  const events: FightEvent[] = [];
  let steppedAt = -1, chargedFrom = -1, holding = true;
  for (let s = 1; s < 200; s++) {
    const swing = fight.world.require(fight.players[0]!, Wielder).swing;
    if (swing?.danger && swing.charge >= toSteps(0.35) + hold) holding = false;
    fight.step([input({ aimX: 0, aimZ: 1, locked: 0, way: "tb", attack: s === PRESS ? "heavy" : null, heavyHeld: s >= PRESS && holding })]);
    events.push(...fight.events);
    const now = fight.world.require(fight.players[0]!, Wielder).swing;
    if (now && now.charge === 1 && chargedFrom < 0) chargedFrom = fight.steps;
    if (steppedAt < 0 && fight.world.require(fight.enemies[0]!, Enemy).state === "sidestep") steppedAt = fight.steps;
  }
  return { events, steppedAt, chargedFrom };
}
const landed = (events: FightEvent[]) => events.some((e) => e.type === "hit");

describe("a Kobold stepping out of a charged heavy", () => {
  test("when it means to, it steps away once the charge has shown for its reaction time, and a blow let go at once misses", () => {
    const { events, steppedAt, chargedFrom } = charged(dodger(1), 0);
    assert.ok(chargedFrom > 0 && steppedAt > 0, `charging ${chargedFrom}, stepped ${steppedAt}`);
    assert.ok(steppedAt - chargedFrom >= toSteps(0.25), `reacted in ${steppedAt - chargedFrom} steps`);
    assert.ok(!landed(events), "out of its way");
  });

  test("when it doesn't (or has no such step), the charged heavy lands, as before", () => {
    assert.ok(landed(charged(dodger(0)).events));
    assert.ok(landed(charged({ ...GUARDIAN, maxHp: 10_000 }).events));
  });

  test("too slow to react before it goes live, it's hit: never an instant answer", () => {
    const { events, steppedAt } = charged(dodger(1, 0.6));
    assert.ok(landed(events), `stepped at ${steppedAt}`);
  });
});
