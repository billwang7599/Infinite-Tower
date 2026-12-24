import assert from "node:assert/strict";
import { before, describe, test } from "node:test";
import {
  addItem, bagCounts, carriedCounts, emptyBag, emptyEquipment, stow, type Equipment, type ItemCounts, type ItemId,
} from "@infinite-tower/shared";
import { initPhysics } from "@infinite-tower/shared/fight";
import { newPlayer } from "../../../src/core/content/player.js";
import { QUESTS } from "../../../src/core/content/quests.js";
import { SHOPS } from "../../../src/core/content/shops.js";
import { DUMMY_SPOTS } from "../../../src/core/game/training.js";
import type { GameSession } from "../../../src/core/game/session.js";
import type { Story } from "../../../src/core/game/story.js";
import type { PlayerSave } from "../../../src/core/ports.js";
import { startSession, talkTo } from "./helpers.js";

before(() => initPhysics());

const QUEST = "bram-yard";
const onStep = (step: string | null): Story => ({ quests: { [QUEST]: { step, kills: 0 } }, flags: [] });
/** The yard done and the butcher's work taken, so Bram has only his spar left to offer. */
const yardBehind = (): Story => ({
  quests: { ...onStep(null).quests, "butcher-chickens": { step: QUESTS["butcher-chickens"]!.steps[0]!.id, kills: 0 } },
  flags: [],
});
const holding = (hands: Partial<Pick<Equipment, "rightHand" | "leftHand">>) => ({ ...emptyEquipment(), ...hands });
const fresh = (saved: Partial<PlayerSave> = {}) =>
  startSession({ saved: { pad: "kingdom", equipment: emptyEquipment(), knownWords: [], bag: emptyBag(), ...saved } });
const bagWith = (item: ItemId) => stow({ bag: emptyBag(), pack: emptyBag(), quiver: emptyBag() }, item, 1).gear.bag;

const carried = (session: GameSession): ItemCounts => {
  const counts = bagCounts(session.bag);
  for (const item of Object.values(session.gear.equipment)) if (item) counts[item] = (counts[item] ?? 0) + 1;
  return counts;
};

function equipFromBag(session: GameSession, hand: "rightHand" | "leftHand"): void {
  const sword = session.bag.items.find((i) => i.item === "wooden-sword")!;
  session.moveItem({ in: "bag", x: sword.x, y: sword.y }, { in: "slot", slot: hand }, false);
  assert.equal(session.gear.equipment[hand], "wooden-sword");
}

describe("Bram won't start a fight while your hands hold no weapon", () => {
  test("his first talk gives the sword and asks you to put it in a hand and come back; no fight yet", () => {
    const { session, link } = fresh({ story: onStep("bram") });
    const said = talkTo(session, link, "bram");
    assert.equal(said.offer, null);
    assert.deepEqual(carried(session), { "wooden-sword": 1 });
    assert.match(said.lines.at(-1)!, /hand/);
    assert.match(said.lines.at(-1)!, /talk to me again/i);
    session.train();
    assert.equal(session.battle, null);
  });

  test("with the sword still in the bag he won't offer the dummies, and a train sent anyway starts nothing", () => {
    const { session, link } = fresh({ story: onStep("dummy"), bag: bagWith("wooden-sword") });
    const said = talkTo(session, link, "bram");
    assert.equal(said.offer, null);
    assert.match(said.lines.join(" "), /talk to me again/i);
    assert.deepEqual(carried(session), { "wooden-sword": 1 }, "no second sword for one still in the bag");
    session.train();
    assert.equal(session.battle, null);
  });

  for (const hand of ["rightHand", "leftHand"] as const) {
    test(`once the sword is in the ${hand === "rightHand" ? "right" : "left"} hand, he offers all three dummies`, () => {
      const { session, link } = fresh({ story: onStep("bram") });
      talkTo(session, link, "bram");
      equipFromBag(session, hand);
      const said = talkTo(session, link, "bram");
      assert.deepEqual(said.offer, { kind: "train", foe: `${DUMMY_SPOTS.length} Training dummies` });
      session.train();
      assert.equal(session.battle!.room.setup.enemies.length, DUMMY_SPOTS.length);
    });
  }

  test("any weapon in hand will do", () => {
    const { session, link } = fresh({ story: onStep("dummy"), equipment: holding({ leftHand: "sword" }) });
    assert.equal(talkTo(session, link, "bram").offer?.kind, "train");
  });

  test("his spar waits for a weapon in hand too, during the yard and after it", () => {
    for (const [step, story] of [["spar", onStep("spar")], ["done", yardBehind()]] as const) {
      const { session, link } = fresh({ story, bag: bagWith("wooden-sword") });
      const said = talkTo(session, link, "bram");
      assert.equal(said.offer, null, `step ${step}`);
      session.train();
      assert.equal(session.battle, null, `step ${step}`);
      const armed = fresh({ story, equipment: holding({ rightHand: "wooden-sword" }) });
      assert.deepEqual(talkTo(armed.session, armed.link, "bram").offer, { kind: "train", foe: "Bram" });
    }
  });
});

describe("a lost wooden sword", () => {
  const cases: [string, Story][] = [
    ["the dummy step", onStep("dummy")], ["the spar step", onStep("spar")],
    ["the yard done, the butcher's work not yet taken", onStep(null)], ["the yard long behind", yardBehind()],
  ];
  for (const [when, story] of cases) {
    test(`${when}, with no weapon at all: Bram hands over one more, and only while you have none`, () => {
      const { session, link } = fresh({ story });
      const said = talkTo(session, link, "bram");
      assert.equal(said.offer, null);
      assert.deepEqual(carried(session), { "wooden-sword": 1 });
      assert.match(said.lines.join(" "), /Lost it already/);
      assert.match(said.lines.join(" "), /talk to me again/i);
      talkTo(session, link, "bram");
      assert.deepEqual(carried(session), { "wooden-sword": 1 }, "not another while one's in the bag");
      equipFromBag(session, "rightHand");
      talkTo(session, link, "bram");
      assert.deepEqual(carried(session), { "wooden-sword": 1 });
    });
  }

  test("after the yard, no spare while any weapon is carried: in a hand, the bag or the backpack", () => {
    const { equipment, pack } = newPlayer();
    for (const saved of [
      { equipment: { ...equipment, leftHand: "sword" }, pack },
      { equipment, pack, bag: addItem(emptyBag(), "sword", 1).bag },
      { equipment, pack: addItem(pack, "greatsword", 1).bag },
    ] satisfies Partial<PlayerSave>[]) {
      const { session, link } = fresh({ story: yardBehind(), ...saved });
      const before = carriedCounts(session.gear);
      talkTo(session, link, "bram");
      assert.deepEqual(carriedCounts(session.gear), before, JSON.stringify(saved));
    }
  });

  test("no shop buys Wooden swords, so his spares can't be sold for coin", () => {
    for (const [id, shop] of Object.entries(SHOPS)) assert.ok(!shop.buys.includes("wooden-sword"), id);
  });
});
