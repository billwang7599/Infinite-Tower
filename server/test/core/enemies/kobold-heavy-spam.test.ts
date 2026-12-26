/** Heavy after heavy with a greatsword doesn't beat the Kobold Swordsman: it parries a run of heavies (heavy-read.ts). */
import assert from "node:assert/strict";
import { before, test } from "node:test";
import { Body, emptyEquipment, FIXED_DT, IDLE_INPUT, type PlayerInputData } from "@infinite-tower/shared";
import { ENEMY_START, ENEMY_START_YAW, Fight, initPhysics } from "@infinite-tower/shared/fight";
import { ENEMIES } from "../../../src/core/enemies/index.js";
import { setupWith } from "../../fixtures/fight.js";

before(() => initPhysics());

const KOBOLD = ENEMIES["kobold-swordsman"].def;
const SEEDS = Array.from({ length: 20 }, (_, i) => i + 1);

function heavySpam(seed: number): boolean {
  const setup = setupWith(KOBOLD), me = setup.players[0]!;
  const fight = new Fight({
    ...setup, players: [{ ...me, gear: { ...me.gear, equipment: { ...emptyEquipment(), rightHand: "greatsword" } } }],
    enemies: [{ def: KOBOLD, at: ENEMY_START, yaw: ENEMY_START_YAW, seed: (seed * 2654435761) >>> 0 }],
  });
  while (fight.outcome.state === "fighting" && fight.steps < 90 / FIXED_DT) {
    const at = fight.world.require(fight.players[0]!, Body).pos, it = fight.world.require(fight.enemies[0]!, Body).pos;
    const dx = it.x - at.x, dz = it.z - at.z, d = Math.hypot(dx, dz) || 1, n = fight.steps;
    const input: PlayerInputData = { ...IDLE_INPUT, locked: 0, aimX: dx / d, aimZ: dz / d };
    if (d > 1.7) Object.assign(input, { moveX: dx / d, moveZ: dz / d });
    if (d < 2.2) Object.assign(input, { attack: n % 2 === 0 ? "heavy" : null, way: n % 4 < 2 ? "lr" : "rl" });
    fight.step([input]);
  }
  return fight.outcome.state === "won";
}

test("greatsword heavies one after another win well under half the fights against the Kobold Swordsman", () => {
  const wins = SEEDS.filter(heavySpam).length;
  assert.ok(wins <= SEEDS.length * 0.3, `won ${wins} of ${SEEDS.length}`);
});
