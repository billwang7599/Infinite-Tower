import assert from "node:assert/strict";
import { before, describe, test, type TestContext } from "node:test";
import {
  addItem, bagCounts, chunkKey, chunksNear, CLOSE_CODES, emptyBag, FIXED_DT, HASH_EVERY_STEPS, Health, IDLE_INPUT, PlayerInput,
  UNIQUE_ITEMS, type Character, type ItemId, type StepInput,
} from "@infinite-tower/shared";
import { Fight, initPhysics } from "@infinite-tower/shared/fight";
import { newPlayer } from "../../../src/core/content/player.js";
import { HOLD_SEAT_MS, IDLE_KICK_MS, OnlinePlayers } from "../../../src/core/game/online.js";
import type { GameSession } from "../../../src/core/game/session.js";
import type { Account } from "../../../src/core/ports.js";
import { getRegion } from "../../../src/core/world/index.js";
import { FakeLink, MemoryPlayerStore } from "../../fixtures/fakes.js";
import { awake, TEST_CHARACTER } from "../../fixtures/world.js";
import { ACCOUNT } from "./helpers.js";
import { testRandom } from "../../fixtures/random.js";

before(() => initPhysics());

const REGION = getRegion("grass-field");
const B: Account = { id: "player-2", username: "bee" };
const BAG = addItem(emptyBag(), "boar-meat", 3).bag;
const UNIQUE = UNIQUE_ITEMS[0] as ItemId;
const characterOf = (name: string): Character => ({ ...TEST_CHARACTER, name });

async function setup(t: TestContext, opts: { maxPlayers?: number; unique?: boolean } = {}) {
  t.mock.timers.enable({ apis: ["Date"], now: 0 });
  const store = new MemoryPlayerStore();
  const bag = opts.unique ? addItem(BAG, UNIQUE, 1).bag : BAG;
  store.saved.set(ACCOUNT.id, { ...newPlayer(), character: characterOf("Ay"), bag, pad: REGION.id });
  if (opts.unique) store.holds.set(UNIQUE, ACCOUNT.id);
  store.saved.set(B.id, { ...newPlayer(), character: characterOf("Bee"), bag: BAG, pad: REGION.id });
  const players = new OnlinePlayers(store, true, opts.maxPlayers ?? 50, testRandom());
  const join = async (account: Account = ACCOUNT) => {
    const link = new FakeLink();
    const session = await players.join(link, account);
    return { link, session };
  };
  /** Each session still connected sends idle input for the next step; then the clock ticks. */
  const play = (n = 1, sessions: GameSession[] = [...players.sessions()]) => {
    for (let i = 0; i < n; i++) {
      for (const s of sessions) {
        const battle = s.battle;
        if (!battle || battle.over || !s.link.open) continue;
        const step = battle.room.fight.steps + 1;
        s.battleInput(step, [{ step, ...IDLE_INPUT }]);
      }
      players.tick(FIXED_DT);
    }
  };
  const wait = (ms: number) => {
    t.mock.timers.tick(ms);
    play();
  };
  return { store, online: players, join, play, wait };
}

/** Ay in a fight with the boar, invulnerable unless asked, so only the test ends it. */
async function fighting(t: TestContext, opts: { maxPlayers?: number; unique?: boolean; hurtable?: boolean } = {}) {
  const all = await setup(t, opts);
  const { link, session } = await all.join();
  assert.ok(session);
  awake(session.overworld, session.me);
  if (!opts.hurtable) session.cheat({ kind: "invulnerable", on: true });
  session.cheat({ kind: "encounter", enemy: "wild-boar" });
  assert.ok(session.liveBattle);
  all.play(3);
  return { ...all, link, session, room: session.battle!.room, seat: session.battle!.seat };
}

const boarMeat = (store: MemoryPlayerStore, id = ACCOUNT.id) => bagCounts(store.saved.get(id)!.bag)["boar-meat"];

describe("a connection dropped mid-fight", () => {
  test("keeps the fighter in the fight, standing idle, and the fight runs on without waiting for them", async (t) => {
    const { online, link, session, room, seat, play, store } = await fighting(t);
    const step = room.fight.steps + 1;
    session.battleInput(step, [{ step, ...IDLE_INPUT, moveX: 1, attack: "light" } as StepInput]);
    play(1);
    link.close(1006, "gone");
    online.dropped(session, link);
    assert.equal(online.count, 1);
    assert.equal(session.away, true);
    assert.ok(session.liveBattle);
    assert.equal(boarMeat(store), 3, "saved at once, with what they came in with");
    const before = room.fight.steps;
    play(30);
    assert.equal(room.fight.steps - before, 30, "nobody waits for their input");
    const input = room.fight.world.require(room.fight.players[seat]!, PlayerInput);
    assert.equal(input.moveX, 0);
    assert.equal(input.attack, null);
  });

  test("back within the time: the same seat, HP and foe, the whole fight sent, and in control again", async (t) => {
    const { online, join, link, session, room, seat, wait } = await fighting(t);
    link.close(1006, "gone");
    online.dropped(session, link);
    wait(HOLD_SEAT_MS - 1000);
    const hp = room.fight.world.require(room.fight.players[seat]!, Health).hp;
    const back = await join();
    assert.equal(back.session, session, "the session held for them, not a new load");
    assert.equal(session.away, false);
    assert.equal(session.battle?.room, room);
    const kinds = back.link.sent.map((m) => m.t);
    assert.deepEqual(kinds.slice(0, 2), ["welcome", "world"]);
    const encounter = back.link.last("encounter");
    assert.equal(encounter.seat, seat);
    assert.ok(encounter.joined);
    assert.equal(encounter.joined.step, room.fight.steps);
    assert.equal(room.fight.world.require(room.fight.players[seat]!, Health).hp, hp);
    wait(HOLD_SEAT_MS);
    assert.ok(session.liveBattle, "still fighting long after the hold would have run out");
    assert.equal(online.count, 1);
  });

  test("back: the fight is held in the same land, and all of it that's drawn whole is sent before it", async (t) => {
    const { online, join, link, session, wait } = await fighting(t);
    const { arena } = link.last("encounter").setup;
    link.close(1006, "gone");
    online.dropped(session, link);
    wait(2000);
    const { sent } = (await join()).link, at = sent.findIndex((m) => m.t === "encounter"), encounter = sent[at];
    assert.deepEqual(encounter?.t === "encounter" && encounter.setup.arena, arena);
    const has = new Set(sent.slice(0, at).flatMap((m) => (m.t === "chunks" ? m.chunks.map((c) => chunkKey(c.x, c.z)) : [])));
    for (const c of chunksNear(session.overworld.map.layout.bounds, arena.place.x, arena.place.z, 20)) {
      assert.ok(has.has(chunkKey(c.x, c.z)), `${c.x},${c.z}`);
    }
  });

  test("back: the client's copy, loaded from what was sent, hashes the same as the server's", async (t) => {
    const { online, join, link, session, room, wait } = await fighting(t);
    link.close(1006, "gone");
    online.dropped(session, link);
    wait(2000);
    const back = await join();
    const { setup, joined } = back.link.last("encounter");
    const copy = new Fight(setup);
    copy.load(joined!.fight);
    const hashes = new Map<number, number>();
    for (let i = 0; i < HASH_EVERY_STEPS * 3; i++) {
      const step = room.fight.steps + 1;
      session.battleInput(step, [{ step, ...IDLE_INPUT }]);
      online.tick(FIXED_DT);
      copy.step([IDLE_INPUT]);
      hashes.set(copy.steps, copy.hash());
    }
    const sent = back.link.all("battleHash");
    assert.ok(sent.length >= 2);
    for (const { step, hash } of sent) assert.equal(hash, hashes.get(step), `step ${step}`);
    copy.dispose();
  });

  test("not back in time: it counts as leaving, a loss, with the drops where they stood", async (t) => {
    const { online, link, session, store, wait } = await fighting(t);
    link.close(1006, "gone");
    online.dropped(session, link);
    wait(HOLD_SEAT_MS - 1);
    assert.equal(online.count, 1);
    wait(1);
    assert.equal(online.count, 0);
    assert.equal(boarMeat(store), undefined);
    assert.equal(store.saved.get(ACCOUNT.id)!.pad, REGION.id);
  });

  test("killed while away: a normal death, once, and gone from the server", async (t) => {
    const { online, link, session, room, seat, store, play } = await fighting(t, { hurtable: true });
    link.close(1006, "gone");
    online.dropped(session, link);
    const savesBefore = store.saves.length;
    room.fight.world.require(room.fight.players[seat]!, Health).hp = 0;
    play(3);
    assert.equal(online.count, 0);
    assert.equal(boarMeat(store), undefined);
    const lost = store.saves.slice(savesBefore).filter((s) => bagCounts(s.data.bag)["boar-meat"] === undefined);
    assert.ok(lost.length >= 1);
    // Only one death: the core lost its fill once.
    const cores = new Set(store.saves.slice(savesBefore).map((s) => JSON.stringify(s.data.core)));
    assert.equal(cores.size, 1);
  });

  test("a second drop in the same fight gets its own full time", async (t) => {
    const { online, join, link, session, wait } = await fighting(t);
    link.close(1006, "gone");
    online.dropped(session, link);
    wait(HOLD_SEAT_MS - 1000);
    const back = await join();
    wait(5000);
    back.link.close(1006, "gone");
    online.dropped(session, back.link);
    wait(HOLD_SEAT_MS - 1000);
    assert.ok(session.liveBattle);
    const again = await join();
    assert.equal(again.session, session);
    assert.ok(session.liveBattle);
  });

  test("another tab joining mid-fight takes over the fight; the old tab's close changes nothing", async (t) => {
    const { online, join, link, session, room, play } = await fighting(t);
    const other = await join();
    assert.equal(other.session, session);
    assert.equal(link.closed?.code, CLOSE_CODES.replaced);
    online.dropped(session, link);
    online.closed(session, link, true);
    assert.equal(session.away, false);
    assert.ok(other.link.last("encounter").joined);
    play(3);
    assert.ok(session.liveBattle);
    assert.equal(session.battle?.room, room);
    assert.equal(online.isOn(session, link), false);
    assert.equal(online.isOn(session, other.link), true);
  });

  test("the server full while the seat waits: their own place is kept", async (t) => {
    const { online, join, link, session } = await fighting(t, { maxPlayers: 1 });
    link.close(1006, "gone");
    online.dropped(session, link);
    const stranger = await join(B);
    assert.equal(stranger.session, null);
    assert.equal(stranger.link.closed?.code, CLOSE_CODES.full);
    const back = await join();
    assert.equal(back.session, session);
  });

  test("a unique thing they carry stays theirs while away, and comes back with them once", async (t) => {
    const { online, join, link, session, store, wait } = await fighting(t, { unique: true });
    link.close(1006, "gone");
    online.dropped(session, link);
    wait(1000);
    assert.equal(online.uniques.isFree(UNIQUE), false);
    await join();
    assert.equal(bagCounts(session.gear.bag)[UNIQUE], 1);
    assert.equal(bagCounts(store.saved.get(ACCOUNT.id)!.bag)[UNIQUE], 1);
  });

  test("the server stopping while they're away: the next start loads what they came in with, a unique once", async (t) => {
    const { online, link, session, store } = await fighting(t, { unique: true });
    link.close(1006, "gone");
    online.dropped(session, link);
    // No shutdown hook: the process just ends, and the next server starts from the store.
    const next = new OnlinePlayers(store, true, 50, testRandom());
    const again = await next.join(new FakeLink(), ACCOUNT);
    assert.ok(again);
    assert.equal(again.liveBattle, null);
    assert.equal(bagCounts(again.gear.bag)["boar-meat"], 3);
    assert.equal(bagCounts(again.gear.bag)[UNIQUE], 1);
    assert.equal(store.holds.get(UNIQUE), ACCOUNT.id);
  });

  test("a fight already over when the connection drops: they leave at once, as before", async (t) => {
    const { online, link, session, play } = await fighting(t);
    session.cheat({ kind: "kill" });
    play(3);
    assert.equal(session.battle?.over, true);
    link.close(1006, "gone");
    online.dropped(session, link);
    assert.equal(online.count, 0);
  });

  test("a close the server made on purpose (flooding) is a leave: the fight is lost at once", async (t) => {
    const { online, link, session, store } = await fighting(t);
    link.close(1008, "too many messages");
    online.closed(session, link, true);
    assert.equal(online.count, 0);
    assert.equal(boarMeat(store), undefined);
  });

  test("the idle kick mid-fight is a leave, as before", async (t) => {
    const { online, link, store, wait } = await fighting(t);
    wait(IDLE_KICK_MS);
    assert.equal(link.closed?.code, CLOSE_CODES.idle);
    assert.equal(online.count, 0);
    assert.equal(boarMeat(store), undefined);
  });
});

describe("a dropped connection in a fight with others", () => {
  async function together(t: TestContext) {
    const all = await setup(t);
    const a = await all.join(), b = await all.join(B);
    assert.ok(a.session && b.session);
    for (const s of [a.session, b.session]) {
      awake(s.overworld, s.me);
      s.cheat({ kind: "invulnerable", on: true });
    }
    a.session.cheat({ kind: "encounter", enemy: "wild-boar" });
    const at = a.session.overworld.playerPos(a.session.me);
    b.session.overworld.place(b.session.me, { x: at.x + 1, z: at.z });
    all.play(3);
    b.session.joinBattle();
    all.play(3);
    assert.equal(b.session.battle?.room, a.session.battle?.room);
    return { ...all, a: { ...a, session: a.session }, b: { ...b, session: b.session } };
  }

  test("won by an ally while away: the win is theirs, kept and saved, and they're out", async (t) => {
    const { online, store, a, b, play } = await together(t);
    b.link.close(1006, "gone");
    online.dropped(b.session, b.link);
    a.session.cheat({ kind: "kill" });
    play(3);
    assert.equal(a.session.battle?.over, true);
    assert.equal(online.isOn(b.session, b.link), false);
    assert.equal(boarMeat(store, B.id), 3);
    assert.equal(online.count, 1);
  });

  test("everyone away: the fight runs on, and once the time is up both have lost", async (t) => {
    const { online, store, a, b, play, wait } = await together(t);
    const { room } = a.session.battle!;
    for (const p of [a, b]) {
      p.link.close(1006, "gone");
      online.dropped(p.session, p.link);
    }
    const before = room.fight.steps;
    play(20);
    assert.equal(room.fight.steps - before, 20);
    wait(HOLD_SEAT_MS);
    assert.equal(online.count, 0);
    assert.equal(boarMeat(store), undefined);
    assert.equal(boarMeat(store, B.id), undefined);
  });

  test("a duel: the same time to come back, and not back in time is a forfeit that costs nothing", async (t) => {
    const all = await setup(t);
    const a = await all.join(), b = await all.join(B);
    assert.ok(a.session && b.session);
    a.session.challenge();
    b.session.answerChallenge(true);
    all.play(3);
    assert.ok(a.session.liveBattle?.room.fight.duel);
    b.link.close(1006, "gone");
    all.online.dropped(b.session, b.link);
    all.wait(HOLD_SEAT_MS - 1000);
    assert.ok(a.session.liveBattle);
    const back = await all.join(B);
    assert.equal(back.session, b.session);
    back.link.close(1006, "gone");
    all.online.dropped(b.session, back.link);
    all.wait(HOLD_SEAT_MS);
    all.play(2);
    assert.equal(a.session.liveBattle, null);
    assert.equal(a.link.last("battleResult").won, true);
    assert.equal(boarMeat(all.store, B.id), 3);
  });
  test("a duel with both away: once the time is up both are out and the duel is over", async (t) => {
    const all = await setup(t);
    const a = await all.join(), b = await all.join(B);
    assert.ok(a.session && b.session);
    a.session.challenge();
    b.session.answerChallenge(true);
    all.play(3);
    const { room } = a.session.battle!;
    for (const p of [a, b]) {
      p.link.close(1006, "gone");
      all.online.dropped(p.session!, p.link);
    }
    all.wait(HOLD_SEAT_MS);
    all.play(2);
    assert.equal(all.online.count, 0);
    assert.equal(room.over, true);
  });
});

describe("a save reset", () => {
  test("its close is never held: the session goes at once", async (t) => {
    const { online, join } = await setup(t);
    const { link, session } = await join();
    assert.ok(session);
    session.cheat({ kind: "resetSave" });
    online.closed(session, link, false);
    assert.equal(online.count, 0);
  });
});
