import assert from "node:assert/strict";
import { before, describe, test } from "node:test";
import { toSteps, type EnemyDef, type Strike } from "@infinite-tower/shared";
import { Fight, initPhysics, type FightEvent } from "@infinite-tower/shared/fight";
import { ARENA, enemy, GUARDIAN, input, player, swings, swingTime } from "../fixtures.js";

before(() => initPhysics());

const reader = (firstChance: number, againChance: number): EnemyDef => ({
  ...GUARDIAN, maxHp: 10_000,
  attacks: { weapon: swings({ firstDelay: 999, heavyParry: { firstChance, againChance } }) },
});

/** A player throwing `strikes` at it one after another, each once the last is over; the parries it answers with. */
function throwAt(def: EnemyDef, strikes: Strike[]): { parriedSwing: number[]; events: FightEvent[] } {
  const fight = new Fight({ arena: ARENA, players: [player({ x: 0, y: 0.05, z: 0 })], enemies: [enemy(def, { x: 0, y: 0.05, z: 1.6 })] });
  const gap = toSteps(swingTime("heavy") + 1.5), events: FightEvent[] = [], parriedSwing: number[] = [];
  for (let s = 1; s < gap * strikes.length + 60; s++) {
    const i = Math.floor((s - 5) / gap), press = s >= 5 && (s - 5) % gap === 0 ? strikes[i] ?? null : null;
    fight.step([input({ aimX: 0, aimZ: 1, locked: 0, way: "lr", attack: press })]);
    for (const ev of fight.events) {
      events.push(ev);
      if (ev.type === "parry" && ev.by === fight.enemies[0]) parriedSwing.push(i);
    }
  }
  return { parriedSwing, events };
}

describe("a swordsman meeting heavy after heavy", () => {
  test("never the first of a run; from the second it parries when it means to", () => {
    const { parriedSwing } = throwAt(reader(1, 1), ["heavy", "heavy", "heavy"]);
    assert.ok(!parriedSwing.includes(0), `parried ${parriedSwing}`);
    assert.ok(parriedSwing.includes(1) && parriedSwing.includes(2), `parried ${parriedSwing}`);
  });

  test("a light or a stab starts the run over", () => {
    const { parriedSwing } = throwAt(reader(1, 1), ["heavy", "light", "heavy", "stab", "heavy"]);
    assert.deepEqual(parriedSwing, []);
  });

  test("by its chance only, and with none, heavies are taken as before", () => {
    assert.deepEqual(throwAt(reader(0, 0), ["heavy", "heavy", "heavy"]).parriedSwing, []);
    assert.deepEqual(throwAt({ ...GUARDIAN, maxHp: 10_000 }, ["heavy", "heavy", "heavy"]).parriedSwing, []);
  });
});
