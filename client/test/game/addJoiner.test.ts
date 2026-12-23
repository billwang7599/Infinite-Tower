import assert from "node:assert/strict";
import { before, test } from "node:test";
import { Enemy, Player } from "@infinite-tower/shared";
import { Fight, initPhysics, type FightSetup } from "@infinite-tower/shared/fight";
import { addJoiner } from "../../src/game/addJoiner.js";
import { ARENA, BOAR, enemy, player } from "../../../shared/test/battle/fight/fixtures.js";

before(() => initPhysics());

test("whoever joins while the fight is still flashing in is built after its enemies, as on the server", () => {
  const start = (): FightSetup => ({
    arena: ARENA, players: [player({ x: 0, y: 0.05, z: -5 })], enemies: [enemy(BOAR, { x: 0, y: 0.05, z: 5 })],
  });
  const joining = [player({ x: 3, y: 0.05, z: 0 }), player({ x: -3, y: 0.05, z: 0 })];
  const server = new Fight(start()), setup = start();
  for (const p of joining) {
    server.join(p);
    addJoiner(setup, p);
  }
  const copy = new Fight(setup);
  assert.deepEqual(copy.players, server.players);
  assert.deepEqual(copy.enemies, server.enemies);
  assert.ok(copy.world.has(copy.players[2]!, Player) && copy.world.has(copy.enemies[0]!, Enemy));
});
