import assert from "node:assert/strict";
import { before, describe, test } from "node:test";
import { bagCounts, CLOSE_CODES, emptyEquipment, ITEMS, packFor } from "@infinite-tower/shared";
import { initPhysics } from "@infinite-tower/shared/fight";
import { keptSave, newPlayer } from "../../../src/core/content/player.js";
import { OnlinePlayers } from "../../../src/core/game/online.js";
import { Pile } from "../../../src/core/overworld/components.js";
import type { PlayerId, PlayerSave } from "../../../src/core/ports.js";
import { FakeLink, MemoryPlayerStore } from "../../fixtures/fakes.js";
import { TEST_CHARACTER } from "../../fixtures/world.js";
import { ACCOUNT } from "./helpers.js";
import { testRandom } from "../../fixtures/random.js";

before(() => initPhysics());

/** Every load waits at the gate until `open()`; `failNext` makes the next load to pass reject. */
class GatedStore extends MemoryPlayerStore {
  loads = 0;
  failNext: Error | null = null;
  private waiting: (() => void)[] = [];
  private shut = true;

  override async load(id: PlayerId): Promise<PlayerSave | null> {
    this.loads++;
    if (this.shut) await new Promise<void>((resolve) => this.waiting.push(resolve));
    const fail = this.failNext;
    this.failNext = null;
    if (fail) throw fail;
    return super.load(id);
  }

  open(): void {
    this.shut = false;
    for (const resolve of this.waiting.splice(0)) resolve();
  }
}

const flush = () => new Promise<void>((resolve) => setImmediate(resolve));

/** A save from before the backpack: its old bag spills a pile on load. */
function spillingSave(store: MemoryPlayerStore): void {
  const meat = ITEMS["boar-meat"].stackSize, old = { cols: 6, rows: 4 };
  const items = Array.from({ length: old.cols * old.rows }, (_, i) =>
    ({ item: "boar-meat", count: meat, x: i % old.cols, y: Math.floor(i / old.cols), turned: false }) as const);
  store.saved.set(ACCOUNT.id, {
    ...newPlayer(), character: TEST_CHARACTER,
    bag: { ...old, items }, pack: packFor(null), quiver: packFor(null), equipment: emptyEquipment(),
  });
}

describe("two logins on one account at the same moment", () => {
  test("the second waits for the first, so an old save's spilled pile drops once", async () => {
    const store = new GatedStore(), online = new OnlinePlayers(store, false, 50, testRandom());
    spillingSave(store);
    const { spilled } = keptSave(store.saved.get(ACCOUNT.id)!);
    const firstLink = new FakeLink(), secondLink = new FakeLink();
    const first = online.join(firstLink, ACCOUNT);
    const second = online.join(secondLink, ACCOUNT);
    await flush();
    store.open();
    assert.ok(await first, "the first joined");
    const session = await second;
    assert.ok(session, "the second joined");
    assert.equal(firstLink.closed?.code, CLOSE_CODES.replaced, "a second login still replaces the first");
    assert.equal(online.count, 1);
    const piles = [...session.overworld.world.query(Pile)].map(([, pile]) => bagCounts(pile.items));
    assert.deepEqual(piles, [spilled], "one pile, not two");
    assert.deepEqual(secondLink.last("welcome").gear, firstLink.last("welcome").gear, "it loaded what the first saved");
  });

  test("a first login whose load fails doesn't stop the second", async (t) => {
    t.mock.method(console, "error", () => {});
    const store = new GatedStore(), online = new OnlinePlayers(store, false, 50, testRandom());
    store.saved.set(ACCOUNT.id, { ...newPlayer(), character: TEST_CHARACTER });
    store.failNext = new Error("database hiccup");
    const firstLink = new FakeLink(), secondLink = new FakeLink();
    const first = online.join(firstLink, ACCOUNT);
    const second = online.join(secondLink, ACCOUNT);
    await flush();
    store.open();
    assert.equal(await first, null);
    assert.equal(firstLink.closed?.code, CLOSE_CODES.loadFailed);
    assert.ok(await second, "the second joined");
    assert.equal(online.count, 1);
  });

  test("a first login whose tab closes while loading doesn't stop the second", async () => {
    const store = new GatedStore(), online = new OnlinePlayers(store, false, 50, testRandom());
    store.saved.set(ACCOUNT.id, { ...newPlayer(), character: TEST_CHARACTER });
    const firstLink = new FakeLink(), secondLink = new FakeLink();
    const first = online.join(firstLink, ACCOUNT);
    const second = online.join(secondLink, ACCOUNT);
    await flush();
    firstLink.close(1001, "tab closed");
    store.open();
    assert.equal(await first, null);
    assert.ok(await second, "the second joined");
    assert.deepEqual(firstLink.sent, []);
  });

  test("once both have settled, a later login loads at once, with nothing left waiting", async () => {
    const store = new GatedStore(), online = new OnlinePlayers(store, false, 50, testRandom());
    store.saved.set(ACCOUNT.id, { ...newPlayer(), character: TEST_CHARACTER });
    const a = online.join(new FakeLink(), ACCOUNT), b = online.join(new FakeLink(), ACCOUNT);
    await flush();
    store.open();
    await Promise.all([a, b]);
    const loads = store.loads;
    const third = await online.join(new FakeLink(), ACCOUNT);
    assert.ok(third);
    assert.equal(store.loads, loads + 1);
    assert.equal(online.count, 1);
  });
});
