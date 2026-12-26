import assert from "node:assert/strict";
import { test } from "node:test";
import { PLAYER, toSteps, Wielder } from "@infinite-tower/shared";
import { Fight, initPhysics } from "@infinite-tower/shared/fight";
import { ARENA, enemy, input, player, STATUE } from "../fixtures.js";

await initPhysics();

test("an attack pressed at any step of a dash, its first included, is never dropped: it starts as a dash strike", () => {
  for (const kind of ["heavy", "light"] as const) {
    for (let at = 0; at <= toSteps(PLAYER.dodge.duration) + 2; at++) {
      const fight = new Fight({
        arena: ARENA, players: [player({ x: 0, y: 0.05, z: -7 })], enemies: [enemy(STATUE, { x: 0, y: 0.05, z: 3 })],
      });
      let started = false;
      for (let i = 0; i < 120 && !started; i++) {
        fight.step([input({ moveZ: 1, dodge: i === 0, attack: i === at ? kind : null })]);
        started = fight.world.require(fight.players[0]!, Wielder).swing !== null;
      }
      assert.ok(started, `${kind} pressed ${at} steps into the dash`);
    }
  }
});
