import assert from "node:assert/strict";
import { before, describe, test } from "node:test";
import type { NpcId } from "@infinite-tower/shared";
import { initPhysics } from "@infinite-tower/shared/fight";
import { CAIRN_MOOR_LORE, CAIRN_MOOR_QUESTS } from "../../../src/core/content/lands/cairn-moor.js";
import { LORE } from "../../../src/core/content/lore.js";
import { QUESTS } from "../../../src/core/content/quests.js";
import { newStory, type Story } from "../../../src/core/game/story.js";
import { doStep, goTo, linesFor, offeredQuest, regionOf, startIn, talkTo } from "./helpers.js";

before(() => initPhysics());

const GIVEN: [NpcId, (typeof CAIRN_MOOR_QUESTS)[number], after: string][] = [
  ["foreman", "foreman-stones", "foreman-pit"],
  ["scavenger", "scavenger-roof", "scavenger-chanters"],
  ["herbalist", "herbalist-tarn", "herbalist-mist"],
];
const having = (...done: string[]): Story =>
  ({ ...newStory(), quests: Object.fromEntries(done.map((id) => [id, { step: null, kills: 0 }])) });

describe("the quests that lead to Cairn Moor", () => {
  for (const [npc, id, after] of GIVEN) {
    test(`${id} waits on ${after}`, () => {
      assert.deepEqual(QUESTS[id]!.when, { done: after });
      const story = newStory(), { session, link } = startIn(regionOf(story, npc), { saved: { story } });
      assert.notEqual(offeredQuest(talkTo(session, link, npc).offer), id);
    });

    test(`${id}, played through the server: offered, every step done, rewarded and told`, () => {
      const story = having(after), home = regionOf(story, npc), p = startIn(home, { cheats: true, saved: { story } });
      assert.equal(offeredQuest(talkTo(p.session, p.link, npc).offer), id);
      p.session.acceptQuest(id);
      for (const step of QUESTS[id]!.steps) doStep(p, id, step);
      goTo(p, home);
      const last = talkTo(p.session, p.link, npc);
      assert.equal(last.offer, null);
      assert.deepEqual(last.lines, linesFor(p.session.story, npc, { done: id }));
    });
  }

  test("each reveals a lore entry of its own, and none is left over", () => {
    const told = CAIRN_MOOR_QUESTS.flatMap((id) => QUESTS[id]!.steps.flatMap((s) => s.reward?.lore ?? []));
    assert.deepEqual([...told].sort(), Object.keys(CAIRN_MOOR_LORE).sort());
    for (const id of told) assert.ok(LORE[id].text.length > 0);
  });
});
