import assert from "node:assert/strict";
import { before, describe, test } from "node:test";
import {
  addItem, bagCounts, coinsFor, COIN_VALUE, distXZ, emptyBag, emptyCloth, moneyIn, type Bag, type Hair, type ItemCounts,
} from "@infinite-tower/shared";
import { initPhysics } from "@infinite-tower/shared/fight";
import { BARBER_SHOP, HAIRCUT_PRICE, ITEM_VALUES, SHOPS } from "../../../src/core/content/shops.js";
import { newStory } from "../../../src/core/game/story.js";
import { stopFor } from "../../../src/core/game/talk.js";
import { NPCS } from "../../../src/core/npcs/index.js";
import type { PlayerSave } from "../../../src/core/ports.js";
import { getRegion } from "../../../src/core/world/index.js";
import { TEST_CHARACTER } from "../../fixtures/world.js";
import { bagWith, startIn, talkTo, walkable } from "./helpers.js";

before(() => initPhysics());

const BEFORE: Hair = { style: "short", color: "black" }, AFTER: Hair = { style: "long", color: "silver" };
const STALL_REACH_TILES = 12, ELBOW_ROOM_TILES = 3;

function atBarber(bag: Bag, saved: Partial<PlayerSave> = {}) {
  const character = { ...TEST_CHARACTER, hair: BEFORE };
  const started = startIn("market-ward", { cheats: true, saved: { bag, character, ...saved } });
  const said = talkTo(started.session, started.link, "barber");
  started.session.openShop();
  return { ...started, said };
}
type AtBarber = ReturnType<typeof atBarber>;

function assertUntouched({ session, link }: AtBarber, bag: Bag): void {
  assert.deepEqual(session.character?.hair, BEFORE);
  assert.deepEqual(session.bag, bag);
  assert.equal(link.all("character").length, 0);
}

describe("the barber", () => {
  const at = stopFor(newStory(), NPCS.barber)!.at;

  test("stands in the Market Ward near the food stall, reached on foot, in nobody's way", () => {
    assert.equal(stopFor(newStory(), NPCS.barber)!.region, "market-ward");
    assert.ok(distXZ(at, stopFor(newStory(), NPCS.grocer)!.at) < STALL_REACH_TILES);
    assert.ok(walkable(getRegion("market-ward").spawn, at));
    for (const [id, { stops }] of Object.entries(NPCS)) {
      if (id !== "barber") for (const stop of stops) assert.ok(distXZ(at, stop.at) > ELBOW_ROOM_TILES, id);
    }
  });

  test("offers a haircut at one price, a few coppers, and trades in nothing", () => {
    const { said, link } = atBarber(emptyBag());
    assert.deepEqual(said.offer, { kind: "haircut", name: SHOPS[BARBER_SHOP].name });
    const view = link.last("shop").shop!;
    assert.deepEqual([view.stock, view.buys, view.haircut], [[], {}, { price: HAIRCUT_PRICE }]);
    assert.ok(HAIRCUT_PRICE < ITEM_VALUES["health-potion"]! / 2, "cheap beside the stalls");
  });

  test("cuts and colours for the price: coins, hair and save change together, once, and the visit is over", () => {
    const { session, link, saves } = atBarber(bagWith({ "silver-coin": 1 }));
    session.haircut(AFTER);
    const left = coinsFor(COIN_VALUE["silver-coin"] - HAIRCUT_PRICE);
    assert.deepEqual(bagCounts(session.bag), left);
    assert.deepEqual(session.character, { ...TEST_CHARACTER, hair: AFTER });
    assert.deepEqual(link.last("character").character.hair, AFTER);
    assert.deepEqual(session.overworld.playerData(session.me).character.hair, AFTER, "for the others to see");
    assert.deepEqual(link.last("trade").news, { kind: "haircut", price: HAIRCUT_PRICE, onCloth: false });
    assert.deepEqual(link.last("trade").gear, session.gear);
    assert.equal(link.last("shop").shop, null);

    session.haircut(BEFORE);
    assert.deepEqual(session.character?.hair, AFTER, "a second one takes a second visit");
    session.disconnect();
    const withNew = saves.filter((s) => s.character?.hair?.style === AFTER.style);
    assert.ok(withNew.length > 0);
    for (const save of withNew) assert.deepEqual(bagCounts(save.bag), left, "never saved without being paid for");
    for (const save of saves) if (!withNew.includes(save)) assert.equal(moneyIn(save.bag), COIN_VALUE["silver-coin"]);
  });

  test("only the style or only the colour costs the same", () => {
    for (const hair of [{ ...BEFORE, style: "bob" }, { ...BEFORE, color: "red" }] as const) {
      const { session } = atBarber(bagWith({ "copper-coin": HAIRCUT_PRICE }));
      session.haircut(hair);
      assert.deepEqual(session.character?.hair, hair);
      assert.equal(moneyIn(session.bag), 0);
    }
  });

  test("changes no stats", () => {
    const { session } = atBarber(bagWith({ "copper-coin": HAIRCUT_PRICE }));
    const { stats, core, vitals } = session;
    session.haircut(AFTER);
    assert.deepEqual([session.stats, session.core, session.vitals], [stats, core, vitals]);
  });

  test("too few coins change nothing, and the visit goes on", () => {
    const bag = bagWith({ "copper-coin": HAIRCUT_PRICE - 1 }), visit = atBarber(bag);
    visit.session.haircut(AFTER);
    assertUntouched(visit, bag);
    assert.deepEqual(visit.link.last("trade").news, { kind: "refused", reason: "tooPoor" });
    assert.ok(visit.link.last("shop").shop);
  });

  test("the hair you have already isn't sold to you", () => {
    const bag = bagWith({ "silver-coin": 1 }), visit = atBarber(bag);
    visit.session.haircut({ ...BEFORE });
    assertUntouched(visit, bag);
    assert.deepEqual(visit.link.last("trade").news, { kind: "refused", reason: "sameHair" });
  });

  describe("change that doesn't fit in the bag", () => {
    const filled = (grid: Bag, free: number): Bag =>
      ({ ...grid, items: addItem({ ...grid, items: [] }, "boar-tusk", (grid.cols * grid.rows - free) / 2).bag.items });
    // A gold coin's change is two stacks: silver goes where the gold lay, copper has nowhere.
    const full = (): Bag => {
      let bag = addItem(filled(emptyBag(), 2), "gold-coin", 1).bag;
      bag = addItem(bag, "bread", 1).bag;
      return bag;
    };

    test("lands on the cloth, as at the stalls", () => {
      const { session, link } = atBarber(full());
      session.haircut(AFTER);
      assert.deepEqual(link.last("trade").news, { kind: "haircut", price: HAIRCUT_PRICE, onCloth: true });
      const { bag, pack, cloth } = session.gear;
      assert.equal(moneyIn(bag, pack, cloth), COIN_VALUE["gold-coin"] - HAIRCUT_PRICE);
      assert.ok(cloth.items.length > 0, "still there once the visit is over");
    });

    test("with no room there either, nothing is cut", () => {
      const bag = full(), visit = atBarber(bag);
      visit.session.gear = { ...visit.session.gear, cloth: filled(emptyCloth(), 0) };
      visit.session.haircut(AFTER);
      assertUntouched(visit, bag);
      assert.deepEqual(visit.link.last("trade").news, { kind: "refused", reason: "noRoom" });
    });
  });

  describe("cuts nobody's hair", () => {
    const COINS: ItemCounts = { "silver-coin": 1 };

    test("who isn't at the barber's: never there, walked off, left, or at another's stall", () => {
      const bag = bagWith(COINS);
      const leave: Record<string, (visit: AtBarber) => void> = {
        walked: ({ session }) => session.input(1, 1, 0),
        left: ({ session }) => session.closeBag(),
        elsewhere: ({ session, link }) => {
          session.closeBag();
          talkTo(session, link, "grocer");
          session.openShop();
        },
      };
      for (const [how, go] of Object.entries(leave)) {
        const visit = atBarber(bag);
        go(visit);
        visit.session.haircut(AFTER);
        assertUntouched(visit, bag);
        assert.equal(visit.link.all("trade").length, 0, how);
      }
      const { session } = startIn("market-ward", { saved: { bag, character: { ...TEST_CHARACTER, hair: BEFORE } } });
      session.haircut(AFTER);
      assert.deepEqual(session.character?.hair, BEFORE);
    });

    test("who is in a fight", () => {
      const bag = bagWith(COINS), visit = atBarber(bag);
      visit.session.cheat({ kind: "encounter", enemy: "wild-boar" });
      visit.session.haircut(AFTER);
      assertUntouched(visit, bag);
    });

    test("who hasn't picked any yet: they pay nothing and keep their free answer", () => {
      const bag = bagWith(COINS);
      const { session, link } = atBarber(bag, { character: TEST_CHARACTER });
      session.haircut(AFTER);
      assert.equal(session.character?.hair, undefined);
      session.setHair(AFTER);
      assert.deepEqual(session.character?.hair, AFTER);
      assert.deepEqual(session.bag, bag);
      assert.equal(link.all("trade").length, 0);
    });
  });
});
