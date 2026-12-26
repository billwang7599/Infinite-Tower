import assert from "node:assert/strict";
import { before, describe, test } from "node:test";
import { distXZ, inRect, isSolid, ITEM_IDS, regionAt, tileAt, type NpcId } from "@infinite-tower/shared";
import { initPhysics } from "@infinite-tower/shared/fight";
import { FALLOW_ORCHARD_LORE, FALLOW_ORCHARD_QUESTS } from "../../../../src/core/content/lands/fallow-orchard.js";
import { QUESTS } from "../../../../src/core/content/quests.js";
import { newStory, type Story } from "../../../../src/core/game/story.js";
import { NPCS } from "../../../../src/core/npcs/index.js";
import { getRegion, WORLD } from "../../../../src/core/world/index.js";
import { FALLOW_ORCHARD } from "../../../../src/core/world/regions/fallow-orchard.js";
import { doStep, goTo, linesFor, offeredQuest, regionOf, startIn, talkTo, walkable } from "../../game/helpers.js";

before(() => initPhysics());

const ORCHARD = getRegion("fallow-orchard"), { layout } = WORLD;
const areaOf = (quest: string) => {
  const step = QUESTS[quest]!.steps.find((s) => s.task.kind === "reach")!;
  assert.ok(step.task.kind === "reach" && step.task.region === "fallow-orchard" && step.task.area);
  return step.task.area;
};

describe("Fallow Orchard", () => {
  test("its fruit trees stand in rows: most trees inside it have another three tiles along", () => {
    const { tiles } = FALLOW_ORCHARD, tree = (r: number, c: number) => tiles[r]?.[c] === "T";
    let inside = 0, inRow = 0;
    for (let r = 6; r < 35; r++) {
      for (let c = 4; c < 44; c++) {
        if (!tree(r, c) || tree(r, c - 1) || tree(r, c + 1)) continue;
        inside++;
        if (tree(r, c - 3) || tree(r, c + 3)) inRow++;
      }
    }
    assert.ok(inside >= 60 && inRow / inside > 0.7, `${inRow} of ${inside}`);
  });

  test("something other than grass and trees is never further than 14 tiles from open ground", () => {
    const PLAIN = new Set(["grass", "tree", "path", "tallGrass", "flowers", "water", "rock"]), { area } = regionAt(layout, ORCHARD.spawn.x, ORCHARD.spawn.z);
    const seen: { x: number; z: number }[] = [], open: { x: number; z: number }[] = [];
    for (let x = area.x; x < area.x + area.w; x++) {
      for (let z = area.z; z < area.z + area.h; z++) {
        const at = { x: x + 0.5, z: z + 0.5 };
        if (!PLAIN.has(tileAt(layout, at.x, at.z)!)) seen.push(at);
        if (!isSolid(layout, at.x, at.z)) open.push(at);
      }
    }
    for (const at of open) assert.ok(seen.some((s) => distXZ(s, at) <= 14), JSON.stringify(at));
  });

  test("the press house can be walked into, and the pond's shore walked to, by both ways in", () => {
    for (const quest of FALLOW_ORCHARD_QUESTS) {
      const { x, z, w, h } = areaOf(quest), open: { x: number; z: number }[] = [];
      for (let i = 0; i < w; i++) for (let k = 0; k < h; k++) if (!isSolid(layout, x + i + 0.5, z + k + 0.5)) open.push({ x: x + i + 0.5, z: z + k + 0.5 });
      assert.ok(open.length >= 10, `${quest}: ${open.length} open tiles`);
      for (const from of ["waking-hollow", "long-mere"]) assert.ok(open.every((to) => walkable(getRegion(from).spawn, to)), `${quest} from ${from}`);
    }
  });

  test("no beast wakes inside something left lying: each has open ground on every side", () => {
    for (const { enemy, at } of ORCHARD.spawns) {
      for (const [dx, dz] of [[0, 0], [0.6, 0], [-0.6, 0], [0, 0.6], [0, -0.6]] as const) assert.ok(!isSolid(layout, at.x + dx, at.z + dz), `${enemy} at ${at.x}, ${at.z}`);
    }
  });

  test("an old tusker has the press house, too far in to notice anyone on the road past it", () => {
    const house = areaOf("cook-press"), [tusker] = ORCHARD.spawns.filter((s) => s.enemy === "old-tusker" && inRect(house, s.at.x, s.at.z));
    assert.ok(tusker);
    assert.ok(!isSolid(layout, tusker.at.x, tusker.at.z));
  });

  test("boars live by the brook and in the long grass, where Tobin says they do", () => {
    assert.ok(ORCHARD.spawns.filter((s) => s.enemy === "wild-boar").length >= 2);
    assert.ok(ORCHARD.grass?.enemies.some((e) => e.enemy === "wild-boar"));
  });
});

describe("the Orchard's quests", () => {
  const CASES: [string, NpcId, string][] = [["cook-press", "cook", "cook-meat"], ["tobin-winter", "tobin", "tobin-kobold"]];

  test("each pays about what today's do, in things the game has, and its lore is told by nobody else", () => {
    const loreOf = (id: string) => QUESTS[id]!.steps.flatMap((s) => s.reward?.lore ?? []);
    assert.deepEqual(FALLOW_ORCHARD_QUESTS.flatMap(loreOf).sort(), Object.keys(FALLOW_ORCHARD_LORE).sort());
    for (const id of FALLOW_ORCHARD_QUESTS) {
      for (const [item, count] of QUESTS[id]!.steps.flatMap((s) => Object.entries(s.reward?.items ?? {}))) {
        assert.ok((ITEM_IDS as readonly string[]).includes(item), item);
        if (item === "silver-coin") assert.ok(count <= 3, id);
      }
      const others = Object.keys(QUESTS).filter((o) => o !== id).flatMap(loreOf);
      for (const l of loreOf(id)) assert.ok(!others.includes(l), l);
    }
  });

  for (const [quest, npc, first] of CASES) {
    const before_: Story = {
      ...newStory(),
      quests: Object.fromEntries(["bram-yard", ...Object.keys(NPCS[npc].quests ?? {}).filter((id) => id !== quest)].map((id) => [id, { step: null, kills: 0 }])),
    };
    test(`${quest}, played through the server from accept to reward`, () => {
      assert.deepEqual(QUESTS[quest]!.when, { done: first });
      const home = regionOf(before_, npc), p = startIn(home, { cheats: true, saved: { story: before_ } });
      goTo(p, home);
      assert.equal(offeredQuest(talkTo(p.session, p.link, npc).offer), quest);
      p.session.acceptQuest(quest);
      for (const step of QUESTS[quest]!.steps) {
        // What they say while you're about it is there for every step.
        assert.ok(linesFor(p.session.story, npc, { quest, step: step.id }), `${npc} has a word at ${step.id}`);
        doStep(p, quest, step);
      }
      goTo(p, home);
      const after = talkTo(p.session, p.link, npc);
      assert.equal(after.offer, null);
      assert.deepEqual(after.lines, linesFor(p.session.story, npc, { done: quest }));
    });
  }
});
