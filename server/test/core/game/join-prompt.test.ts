/** The JOIN THE FIGHT prompt: a nearby player is sent as joinable exactly when joinBattle would take you in. */
import assert from "node:assert/strict";
import { before, describe, test } from "node:test";
import { FIXED_DT, Health, IDLE_INPUT, type PlayerSnap } from "@infinite-tower/shared";
import { initPhysics } from "@infinite-tower/shared/fight";
import { newPlayer } from "../../../src/core/content/player.js";
import { MAX_BATTLE_PLAYERS } from "../../../src/core/battle/room.js";
import { OnlinePlayers } from "../../../src/core/game/online.js";
import type { GameSession } from "../../../src/core/game/session.js";
import type { Account } from "../../../src/core/ports.js";
import { getRegion } from "../../../src/core/world/index.js";
import { FakeLink, MemoryPlayerStore } from "../../fixtures/fakes.js";
import { awake, TEST_CHARACTER } from "../../fixtures/world.js";
import { ACCOUNT } from "./helpers.js";
import { testRandom } from "../../fixtures/random.js";

before(() => initPhysics());

const REGION = getRegion("grass-field");
const ACCOUNTS: Account[] = [ACCOUNT, ...[2, 3, 4, 5, 6].map((n) => ({ id: `player-${n}`, username: `p${n}` }))];

async function players(count: number) {
  const store = new MemoryPlayerStore();
  ACCOUNTS.slice(0, count).forEach((account, i) => {
    store.saved.set(account.id, { ...newPlayer(), character: { ...TEST_CHARACTER, name: `P${i}` }, pad: REGION.id });
  });
  const online = new OnlinePlayers(store, true, 50, testRandom());
  const all: { link: FakeLink; session: GameSession }[] = [];
  for (const account of ACCOUNTS.slice(0, count)) {
    const link = new FakeLink();
    const session = await online.join(link, account);
    assert.ok(session);
    awake(session.overworld, session.me);
    all.push({ link, session });
  }
  return { online, all };
}

const place = (s: GameSession, at: { x: number; z: number }) => s.overworld.place(s.me, at);
const nextTo = (host: GameSession, by: number) => {
  const at = host.overworld.playerPos(host.me);
  return { x: at.x + by, z: at.z };
};

/** Enough ticks for at least one `state` message, every fighter idling. */
function play(online: OnlinePlayers, sessions: GameSession[], n = 12): void {
  for (let i = 0; i < n; i++) {
    for (const s of sessions) {
      const battle = s.battle;
      if (!battle || battle.over) continue;
      const step = battle.room.fight.steps + 1;
      s.battleInput(step, [{ step, ...IDLE_INPUT }]);
    }
    online.tick(FIXED_DT);
  }
}

/** How `watcher` was last sent `other`. */
function seen(link: FakeLink, other: GameSession): PlayerSnap {
  const snap = link.last("state").players.find((p) => p.id === other.me);
  assert.ok(snap, "the other player wasn't sent");
  return snap;
}

async function hosting(count = 2) {
  const { online, all } = await players(count);
  const [host, ...rest] = all.map((p) => p.session) as [GameSession, ...GameSession[]];
  host.cheat({ kind: "invulnerable", on: true });
  host.cheat({ kind: "encounter", enemy: "wild-boar" });
  for (const s of rest) place(s, nextTo(host, 1));
  play(online, [host]);
  return { online, all, host, watcher: all.at(-1)! };
}

describe("the join prompt: who is sent as joinable", () => {
  test("a player on the overworld isn't", async () => {
    const { online, all } = await players(2);
    place(all[1]!.session, nextTo(all[0]!.session, 1));
    play(online, []);
    assert.equal(seen(all[1]!.link, all[0]!.session).joinable, false);
  });

  test("a player in an undecided fight with a free seat is, and joining them works", async () => {
    const { online, host, watcher } = await hosting();
    assert.equal(seen(watcher.link, host).joinable, true);
    watcher.session.joinBattle();
    assert.equal(watcher.session.battle?.room, host.battle?.room);
    play(online, [host, watcher.session]);
  });

  test("a winner still in the arena looting is fighting but not joinable, and a join is refused", async () => {
    const { online, host, watcher } = await hosting();
    const fight = host.battle!.room.fight;
    fight.world.require(fight.enemies[0]!, Health).hp = 0;
    play(online, [host]);
    assert.ok(host.arena, "the winner stays in the arena");
    const snap = seen(watcher.link, host);
    assert.equal(snap.fighting, true);
    assert.equal(snap.joinable, false);
    watcher.session.joinBattle();
    assert.equal(watcher.session.battle, null);
  });

  test("the player who fell isn't joinable, the one fighting on still is", async () => {
    const { online, all, host } = await hosting(3);
    const [, guest, watcher] = all;
    guest!.session.joinBattle();
    play(online, [host, guest!.session]);
    host.cheat({ kind: "invulnerable", on: false });
    const fight = host.battle!.room.fight;
    fight.world.require(fight.players[0]!, Health).hp = 0;
    play(online, [host, guest!.session]);
    place(watcher!.session, nextTo(guest!.session, 0.5));
    play(online, [guest!.session]);
    assert.equal(seen(watcher!.link, guest!.session).joinable, true);
  });

  test("duellists aren't joinable, as a join would be refused", async () => {
    const { online, all } = await players(3);
    const [a, b, c] = all.map((p) => p.session);
    a!.challenge();
    b!.answerChallenge(true);
    place(c!, nextTo(a!, 1));
    play(online, [a!, b!]);
    assert.equal(seen(all[2]!.link, a!).fighting, true);
    assert.equal(seen(all[2]!.link, a!).joinable, false);
    assert.equal(seen(all[2]!.link, b!).joinable, false);
  });

  test(`a fight with ${MAX_BATTLE_PLAYERS} players in it isn't`, async () => {
    const { online, all, host } = await hosting(MAX_BATTLE_PLAYERS + 1);
    const joiners = all.slice(1, -1).map((p) => p.session);
    for (const s of joiners) s.joinBattle();
    play(online, [host, ...joiners]);
    assert.equal(seen(all.at(-1)!.link, host).joinable, false);
  });

  test("next to a duel and an open fight, a join goes to the open fight", async () => {
    const { online, all } = await players(4);
    const [a, b, host, joiner] = all.map((p) => p.session) as GameSession[];
    host!.cheat({ kind: "invulnerable", on: true });
    host!.cheat({ kind: "encounter", enemy: "wild-boar" });
    a!.challenge();
    b!.answerChallenge(true);
    play(online, [a!, b!, host!]);
    place(a!, nextTo(host!, 0.4));
    place(joiner!, nextTo(host!, 0.6));
    joiner!.joinBattle();
    assert.equal(joiner!.battle?.room, host!.battle?.room);
  });
});
