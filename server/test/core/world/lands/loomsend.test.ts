import assert from "node:assert/strict";
import { before, describe, test } from "node:test";
import { isSolid, tileAt, type Rect } from "@infinite-tower/shared";
import { initPhysics } from "@infinite-tower/shared/fight";
import { LOOMSEND_LORE, LOOMSEND_QUESTS } from "../../../../src/core/content/lands/loomsend.js";
import { QUESTS } from "../../../../src/core/content/quests.js";
import { newStory, type Story } from "../../../../src/core/game/story.js";
import { NPCS } from "../../../../src/core/npcs/index.js";
import { getRegion, regionRect, START_REGION, WORLD } from "../../../../src/core/world/index.js";
import { doStep, goTo, offeredQuest, regionOf, startIn, talkTo, walkable } from "../../game/helpers.js";

before(() => initPhysics());

const LAND = getRegion("loomsend"), { layout } = WORLD;
const at = (x: number, z: number) => tileAt(layout, LAND.area.x + LAND.area.w / 2 + x, LAND.area.z + LAND.area.h / 2 + z);
const after = (...quests: string[]): Story => ({ ...newStory(), quests: Object.fromEntries(quests.map((q) => [q, { step: null, kills: 0 }])) });
const tilesOf = ({ x, z, w, h }: Rect) => Array.from({ length: w * h }, (_, i) => ({ x: x + (i % w) + 0.5, z: z + Math.floor(i / w) + 0.5 }));
const AREAS = { firstFire: { x: 11, z: 12, w: 7, h: 6 }, westFire: { x: -20, z: -9, w: 7, h: 6 }, stairFoot: { x: -2, z: -13, w: 4, h: 3 }, slab: { x: -5, z: -4, w: 11, h: 7 } };

describe("Loomsend's map", () => {
  test("its trees stand in columns: every one in the open is on a column five apart", () => {
    const columns = new Set<number>();
    for (let x = -21.5; x < 20; x++) for (let z = -12.5; z < 17; z++) if (at(x, z) === "tree") columns.add(Math.floor(x));
    const sorted = [...columns].sort((a, b) => a - b);
    assert.ok(sorted.length >= 5);
    for (let i = 1; i < sorted.length; i++) assert.equal((sorted[i]! - sorted[0]!) % 5, 0, `a tree at ${sorted[i]}`);
  });

  test("one line runs from the bare plinth over the slab to the stair, open all the way", () => {
    for (let z = 14.5; z > -12; z--) for (const x of [-0.5, 0.5]) assert.ok(["path", "ruinFloor"].includes(at(x, z)!), `${x}, ${z}`);
    assert.ok(isSolid(layout, LAND.area.x + LAND.area.w / 2, LAND.area.z + LAND.area.h / 2 - 12.5), "the stair is shut");
  });

  test("the unfinished pad is no pad: nobody wakes on it, and no tile there is a pad's", () => {
    assert.equal(LAND.hasPad, false);
    for (const { x, z } of tilesOf({ x: -26, z: -20, w: 52, h: 40 })) assert.notEqual(at(x, z), "pad");
  });

  test("the chief places can be walked to from both ways in, over open ground", () => {
    const north = { x: 75.5, z: -21.5 }, west = { x: LAND.area.x + 0.5, z: -44.5 };
    for (const [name, rect] of Object.entries(AREAS)) {
      const open = tilesOf(regionRect("loomsend", rect)).filter((t) => !isSolid(layout, t.x, t.z));
      assert.ok(open.length >= 6, name);
      for (const from of [north, west]) assert.ok(walkable(from, open[0]!), name);
    }
  });
});

describe("Loomsend's quests", () => {
  test("Rook is only ever a trail: nobody stands in the land", () => {
    for (const { stops } of Object.values(NPCS)) for (const s of stops) assert.notEqual(s.region, "loomsend");
  });

  test("each is a side quest, waits on the one it follows from, and tells one thing of its own", () => {
    assert.deepEqual(LOOMSEND_QUESTS.map((id) => QUESTS[id]!.when), [{ done: "burner-rook" }, { done: "burner-south" }, { done: "ilse-snapped" }, { done: "chronicler-roads" }]);
    const told = LOOMSEND_QUESTS.flatMap((id) => QUESTS[id]!.steps.flatMap((s) => s.reward?.lore ?? []));
    assert.deepEqual([...told].sort(), Object.keys(LOOMSEND_LORE).sort());
    for (const id of LOOMSEND_QUESTS) assert.equal(QUESTS[id]!.half, "side");
  });

  test("Bryn's leads on to Tamsin's, played through: word of the fires, then the prints at the stair", () => {
    const p = startIn("mistwood", { cheats: true, saved: { story: after("tamsin-son", "burner-rook") } });
    for (const [npc, id] of [["burner", "burner-south"], ["tamsin", "tamsin-ashes"]] as const) {
      goTo(p, regionOf(p.session.story, npc));
      assert.equal(offeredQuest(talkTo(p.session, p.link, npc).offer), id);
      p.session.acceptQuest(id);
      for (const step of QUESTS[id]!.steps) doStep(p, id, step);
      assert.equal(talkTo(p.session, p.link, npc).offer, null, `${npc} has no more to ask`);
    }
  });

  test("the chronicler's four corners are one in each new land, each reachable on foot from the last", () => {
    const seen = QUESTS["chronicler-lands"]!.steps.flatMap(({ task }) => (task.kind === "reach" ? [task] : []));
    assert.deepEqual(seen.map((s) => s.region), ["fallow-orchard", "long-mere", "cairn-moor", "loomsend"]);
    let from = getRegion(START_REGION).spawn;
    for (const { region, area } of seen) {
      const to = tilesOf(area!).find((t) => !isSolid(layout, t.x, t.z));
      assert.ok(to && walkable(from, to), region);
      from = to;
    }
  });
});
