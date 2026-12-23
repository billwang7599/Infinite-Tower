import assert from "node:assert/strict";
import { before, describe, test } from "node:test";
import { addItem, emptyBag, FIXED_DT, IDLE_INPUT } from "@infinite-tower/shared";
import { Fight, initPhysics } from "@infinite-tower/shared/fight";
import { newPlayer } from "../../../src/core/content/player.js";
import { startBattle } from "../../../src/core/game/battle.js";
import { OnlinePlayers } from "../../../src/core/game/online.js";
import type { GameSession } from "../../../src/core/game/session.js";
import { getRegion } from "../../../src/core/world/index.js";
import { FakeLink, MemoryPlayerStore } from "../../fixtures/fakes.js";
import { awake, TEST_CHARACTER } from "../../fixtures/world.js";
import { ACCOUNT, startSession } from "./helpers.js";
import { testRandom } from "../../fixtures/random.js";

before(() => initPhysics());

describe("the dev sword pace", () => {
  test("without CHEATS a requested pace is ignored: fights are brisk, the game's pace, and nothing answers", () => {
    const { session, link } = startSession({ cheats: false });
    session.cheat({ kind: "pace", pace: "snappy" });
    assert.equal(link.all("pace").length, 0);
    startBattle(session, null, "wild-boar", undefined);
    assert.equal(session.battle!.room.fight.pace, "brisk");
    assert.equal(new Fight(link.last("encounter").setup).pace, "brisk", "the client's copy too");
  });

  test("with CHEATS, the next fight its asker starts has it, and their client is told it with the setup", () => {
    const { session, link } = startSession({ cheats: true });
    session.cheat({ kind: "pace", pace: "snappy" });
    assert.deepEqual(link.last("pace"), { t: "pace", pace: "snappy" });
    session.cheat({ kind: "encounter", enemy: "kobold-swordsman" });
    assert.equal(session.battle!.room.fight.pace, "snappy");
    assert.equal(link.last("encounter").setup.pace, "snappy");
  });

  test("a client's copy, built from the setup it's sent, swings in step with the server's", () => {
    const { session, link } = startSession({ cheats: true });
    session.cheat({ kind: "pace", pace: "snappy" });
    session.cheat({ kind: "encounter", enemy: "kobold-swordsman" });
    const setup = link.last("encounter").setup, server = session.battle!.room.fight, client = new Fight(setup);
    const unpaced = new Fight({ ...setup, pace: "classic" });
    assert.equal(client.pace, "snappy");
    for (let i = 0; i < 240; i++) {
      const press = { ...IDLE_INPUT, locked: 0, attack: i % 50 === 0 ? "light" as const : null, way: "lr" as const };
      for (const fight of [server, client, unpaced]) fight.step([press]);
    }
    assert.equal(client.hash(), server.hash());
    assert.notEqual(unpaced.hash(), server.hash(), "a copy at another pace would drift");
  });

  test("a fight under way keeps its pace when its starter picks another", () => {
    const { session } = startSession({ cheats: true });
    session.cheat({ kind: "pace", pace: "brisk" });
    session.cheat({ kind: "encounter", enemy: "wild-boar" });
    session.cheat({ kind: "pace", pace: "snappy" });
    assert.equal(session.battle!.room.fight.pace, "brisk");
  });

  test("a joiner fights at the fight's pace, not their own", async () => {
    const region = getRegion("grass-field"), store = new MemoryPlayerStore();
    const accounts = [ACCOUNT, { id: "player-2", username: "p2" }];
    for (const [i, account] of accounts.entries()) {
      store.saved.set(account.id, {
        ...newPlayer(), character: { ...TEST_CHARACTER, name: `Player ${i + 1}` },
        bag: addItem(emptyBag(), "boar-meat", 1).bag, pad: region.id,
      });
    }
    const online = new OnlinePlayers(store, true, 50, testRandom()), links = accounts.map(() => new FakeLink());
    const [host, guest] = await Promise.all(accounts.map((a, i) => online.join(links[i]!, a))) as GameSession[];
    for (const s of [host!, guest!]) awake(s.overworld, s.me);
    host!.cheat({ kind: "pace", pace: "brisk" });
    guest!.cheat({ kind: "pace", pace: "snappy" });
    host!.cheat({ kind: "encounter", enemy: "wild-boar" });
    const at = host!.overworld.playerPos(host!.me);
    guest!.overworld.place(guest!.me, { x: at.x + 1, z: at.z });
    for (let i = 0; i < 3; i++) {
      const step = host!.battle!.room.fight.steps + 1;
      host!.battleInput(step, [{ step, ...IDLE_INPUT }]);
      online.tick(FIXED_DT);
    }
    guest!.joinBattle();
    assert.equal(guest!.battle?.room, host!.battle?.room);
    assert.equal(links[1]!.last("encounter").setup.pace, "brisk");
    assert.equal(guest!.battle!.room.fight.pace, "brisk");
  });
});
