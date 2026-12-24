import assert from "node:assert/strict";
import { before, describe, test } from "node:test";
import { initPhysics, type FightSetup } from "@infinite-tower/shared/fight";
import { BattleRoom, MAX_START_WAIT_TIME } from "../../../src/core/battle/room.js";
import { FakeLink } from "../../fixtures/fakes.js";
import { setupWith } from "../../fixtures/fight.js";

before(() => initPhysics());

const STEP_SECONDS = 1 / 60;

function duel() {
  const one = setupWith();
  const setup: FightSetup = { ...one, duel: true, enemies: [], players: [one.players[0]!, one.players[0]!] };
  const links = [new FakeLink(), new FakeLink()];
  const room = new BattleRoom(setup, links.map((link) => ({ link, onEnd: () => {} })));
  /** Seat `seat` is in the arena and can see it: its first word, with no step run yet. */
  const here = (seat: number) => room.input(seat, 0, []);
  return { room, links, here };
}

describe("a fight with several players starting", () => {
  test("the first one there waits, told nothing, for the others", () => {
    const { room, links, here } = duel();
    here(0);
    for (let i = 0; i < 60; i++) room.tick();
    assert.equal(room.fight.steps, 0);
    assert.deepEqual(links.map((l) => l.sent.length), [0, 0]);
  });

  test("once all are there, each is sent the fight as it starts, so their copies begin together", () => {
    const { links, here, room } = duel();
    here(0);
    room.tick();
    here(1);
    room.tick();
    for (const link of links) {
      assert.equal(link.sent[0]?.t, "battleSync");
      assert.equal(link.last("battleSync").step, 0);
    }
  });

  test("started by the wait running out, they're sent it too", () => {
    const { links, room, here } = duel();
    here(0);
    for (let i = 0; i < Math.ceil(MAX_START_WAIT_TIME / STEP_SECONDS) + 1; i++) room.tick();
    for (const link of links) assert.equal(link.all("battleSync").length, 1);
  });

  test("a fight with one player isn't sent one: their copy began as they sent their first input", () => {
    const link = new FakeLink();
    const room = new BattleRoom(setupWith(), [{ link, onEnd: () => {} }]);
    room.input(0, 1, []);
    for (let i = 0; i < 5; i++) room.tick();
    assert.equal(link.all("battleSync").length, 0);
  });
});
