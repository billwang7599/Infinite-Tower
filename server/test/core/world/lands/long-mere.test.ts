import assert from "node:assert/strict";
import { before, describe, test } from "node:test";
import { distXZ, inRect, isSolid, tileAt, type NpcId, type Rect, type Vec2 } from "@infinite-tower/shared";
import { initPhysics } from "@infinite-tower/shared/fight";
import { LONG_MERE_LORE, LONG_MERE_QUESTS } from "../../../../src/core/content/lands/long-mere.js";
import { QUESTS } from "../../../../src/core/content/quests.js";
import { newStory, type Story } from "../../../../src/core/game/story.js";
import { ENEMIES } from "../../../../src/core/enemies/index.js";
import { getRegion, regionRect, WORLD } from "../../../../src/core/world/index.js";
import { doStep, goTo, linesFor, offeredQuest, regionOf, startIn, talkTo } from "../../game/helpers.js";

before(() => initPhysics());

const MERE = getRegion("long-mere"), { layout } = WORLD;
const area = (x: number, z: number, w: number, h: number): Rect => regionRect("long-mere", { x, z, w, h });
const BELFRY = area(3, -1, 5, 4), SOUTH_SHORE = area(-6, -14, 14, 3);
const middle = (r: Rect): Vec2 => ({ x: r.x + r.w / 2, z: r.z + r.h / 2 });
/** Where each way in opens onto the land. */
const WAYS_IN: Record<string, Vec2> = {
  field: { x: MERE.area.x + 34.5, z: MERE.area.z + MERE.area.h - 0.5 },
  orchard: { x: MERE.area.x + 0.5, z: MERE.area.z + 17.5 },
  loomsend: { x: MERE.area.x + MERE.area.w - 0.5, z: MERE.area.z + 12.5 },
  pad: MERE.spawn,
};

/** Tiles walked from `from`, never onto a tile `barred` names. */
function walk(from: Vec2, barred: (x: number, z: number) => boolean = () => false): Map<string, number> {
  const start = { x: Math.floor(from.x), z: Math.floor(from.z) }, steps = new Map([[`${start.x},${start.z}`, 0]]), todo = [start];
  for (const { x, z } of todo) {
    const far = steps.get(`${x},${z}`)! + 1;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const n = { x: x + dx, z: z + dz }, key = `${n.x},${n.z}`;
      if (steps.has(key) || !inRect(MERE.area, n.x + 0.5, n.z + 0.5) || isSolid(layout, n.x + 0.5, n.z + 0.5) || barred(n.x, n.z)) continue;
      steps.set(key, far);
      todo.push(n);
    }
  }
  return steps;
}
const stepsTo = (walked: Map<string, number>, to: Vec2) => walked.get(`${Math.floor(to.x)},${Math.floor(to.z)}`);
const onPlanks = (x: number, z: number) => tileAt(layout, x + 0.5, z + 0.5) === "bridge";
const isCauseway = (x: number, z: number) => onPlanks(x, z) && z < MERE.area.z + 18;

describe("the Long Mere", () => {
  test("every way in reaches the belfry, the south shore, the pad and both fires", () => {
    for (const [way, from] of Object.entries(WAYS_IN)) {
      assert.ok(!isSolid(layout, from.x, from.z), way);
      const walked = walk(from);
      for (const to of [middle(BELFRY), middle(SOUTH_SHORE), MERE.spawn, ...MERE.campfires.map((f) => ({ x: f.x, z: f.z - 1 }))]) {
        assert.notEqual(stepsTo(walked, to), undefined, `${way} to ${to.x}, ${to.z}`);
      }
    }
  });

  test("the planks are the short way across; the shore road gets there without them, but a good deal later", () => {
    const from = WAYS_IN.orchard!, to = WAYS_IN.loomsend!;
    const short = stepsTo(walk(from), to), round = stepsTo(walk(from, isCauseway), to);
    assert.ok(short !== undefined && round !== undefined);
    assert.ok(round >= short + 10, `${short} by the planks, ${round} round the shore`);
  });

  test("lurkers lie along the planks, and fewer on the shore road", () => {
    const near = MERE.spawns.filter((s) => s.enemy === "bog-lurker").map((s) => {
      let least = Infinity;
      for (let x = MERE.area.x; x < MERE.area.x + MERE.area.w; x++) for (let z = MERE.area.z; z < MERE.area.z + 18; z++) {
        if (onPlanks(x, z)) least = Math.min(least, distXZ(s.at, { x: x + 0.5, z: z + 0.5 }));
      }
      return least < 4;
    });
    assert.ok(near.filter(Boolean).length > near.filter((n) => !n).length);
  });

  test("the belfry's floor is open, and the lake comes right up to its wall", () => {
    for (let x = BELFRY.x; x < BELFRY.x + BELFRY.w; x++) {
      for (let z = BELFRY.z; z < BELFRY.z + BELFRY.h; z++) assert.ok(!isSolid(layout, x + 0.5, z + 0.5), `${x}, ${z}`);
    }
    assert.equal(tileAt(layout, BELFRY.x - 0.5, BELFRY.z + 1.5), "water");
  });
});

const GIVERS: [NpcId, string][] = [["priest", "priest-belfry"], ["innkeeper", "innkeeper-scales"], ["corwin", "corwin-water"]];
const storyWith = (...done: string[]): Story =>
  ({ ...newStory(), quests: Object.fromEntries(done.map((id) => [id, { step: null, kills: 0 }])) });
const READY = storyWith("bram-yard", "corwin-blind", "corwin-count");

describe("the Long Mere's quests", () => {
  test("are side quests, each with lore of its own that nothing else tells", () => {
    assert.deepEqual([...LONG_MERE_QUESTS], GIVERS.map(([, id]) => id));
    const told = Object.values(QUESTS).flatMap((q) => q.steps.flatMap((s) => s.reward?.lore ?? []));
    for (const id of LONG_MERE_QUESTS) assert.equal(QUESTS[id]!.half, "side", id);
    for (const id of Object.keys(LONG_MERE_LORE)) assert.equal(told.filter((l) => l === id).length, 1, id);
  });

  test("wait on a wooden sword, or on Corwin's count: nobody is sent this far with empty hands", () => {
    for (const [npc] of GIVERS) {
      const id = GIVERS.find(([n]) => n === npc)![1], { session, link } = startIn(regionOf(newStory(), npc));
      assert.notEqual(offeredQuest(talkTo(session, link, npc).offer), id, npc);
    }
  });

  test("the beasts they name stand where they send you, enough of them", () => {
    const here = (enemy: string) => MERE.spawns.filter((s) => s.enemy === enemy);
    const nave = area(2, -3, 8, 6);
    assert.ok(here("goblin-warlock").some((s) => inRect(nave, s.at.x, s.at.z)), "a warlock in the belfry");
    const kills = QUESTS["corwin-water"]!.steps.find((s) => s.task.kind === "kill")!.task;
    assert.ok(kills.kind === "kill" && kills.enemy === "bog-lurker" && here("bog-lurker").length >= kills.count);
    for (const s of MERE.spawns) for (const at of [s.at, s.away]) assert.ok(!isSolid(layout, at.x, at.z), `${s.enemy} at ${at.x}, ${at.z}`);
  });

  test("a bog lurker gives Hesper's scales, most times enough at once", () => {
    const { task } = QUESTS["innkeeper-scales"]!.steps[0]!;
    assert.ok(task.kind === "gather");
    const drop = ENEMIES["bog-lurker"].drops.find((d) => d.item === task.item);
    assert.ok(drop && drop.chance >= 0.5 && drop.count >= task.count);
  });

  for (const [npc, id] of GIVERS) {
    test(`${id}, played through the server from the offer to the reward`, () => {
      const p = startIn(regionOf(READY, npc), { cheats: true, saved: { story: READY } });
      assert.equal(offeredQuest(talkTo(p.session, p.link, npc).offer), id);
      p.session.acceptQuest(id);
      for (const step of QUESTS[id]!.steps) doStep(p, id, step);
      goTo(p, regionOf(p.session.story, npc));
      const after = talkTo(p.session, p.link, npc);
      assert.equal(after.offer, null);
      assert.deepEqual(after.lines, linesFor(p.session.story, npc, { done: id }));
    });
  }

  test("Ottilie asks whether or not Hollis has told you of the pads", () => {
    for (const flags of [[], ["hollis-to-mistwood"]]) {
      const { session, link } = startIn(regionOf(READY, "priest"), { saved: { story: { ...READY, flags } } });
      assert.equal(offeredQuest(talkTo(session, link, "priest").offer), "priest-belfry");
    }
  });
});
