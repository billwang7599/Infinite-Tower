import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { distToRect, isSolid, tileAt, type Rect, type Vec2 } from "@infinite-tower/shared";
import { ENEMIES } from "../../../src/core/enemies/index.js";
import { NPCS } from "../../../src/core/npcs/index.js";
import { START_REGION, WORLD } from "../../../src/core/world/index.js";
import type { Region } from "../../../src/core/world/region.js";

const { layout, regions } = WORLD;
const region = (id: string): Region => regions.find((r) => r.id === id)!;

/** Where a walker can cross from one region into another: open on both sides of their shared edge, or of the strip of
 * land between them. */
function crossings(a: Rect, b: Rect): Vec2[] {
  const open = (x: number, z: number) => !isSolid(layout, x, z), out: Vec2[] = [];
  const [low, high] = a.z + a.h <= b.z ? [a, b] : [b, a];
  if (low.z + low.h <= high.z) {
    for (let x = Math.max(a.x, b.x) + 0.5; x < Math.min(a.x + a.w, b.x + b.w); x++) {
      let all = true;
      for (let z = low.z + low.h - 0.5; z <= high.z + 0.5; z++) all &&= open(x, z);
      if (all) out.push({ x, z: high.z });
    }
    return out;
  }
  const [left, right] = a.x + a.w <= b.x ? [a, b] : [b, a];
  for (let z = Math.max(a.z, b.z) + 0.5; z < Math.min(a.z + a.h, b.z + b.h); z++) {
    let all = true;
    for (let x = left.x + left.w - 0.5; x <= right.x + 0.5; x++) all &&= open(x, z);
    if (all) out.push({ x: right.x, z });
  }
  return out;
}

const WAYS = [
  ["waking-hollow", "fallow-orchard"], ["fallow-orchard", "long-mere"], ["grass-field", "long-mere"], ["long-mere", "loomsend"],
  ["mistwood", "loomsend"], ["old-quarry", "cairn-moor"], ["mistwood", "cairn-moor"],
] as const;

describe("the lands round Highmere", () => {
  for (const [a, b] of WAYS) {
    test(`${region(a).name} and ${region(b).name} meet at a way at least two tiles wide`, () => {
      assert.ok(crossings(region(a).area, region(b).area).length >= 2);
    });
  }

  test("make loops: each new land has two ways in or more", () => {
    for (const id of ["fallow-orchard", "long-mere", "cairn-moor", "loomsend"]) {
      assert.ok(WAYS.filter((w) => (w as readonly string[]).includes(id)).length >= 2, id);
    }
  });

  test("no way out of the world: every open tile is in a region or on a road between two", () => {
    const { bounds, tiles } = layout;
    tiles.forEach((row, r) => [...row].forEach((_, c) => {
      const x = bounds.x + c + 0.5, z = bounds.z + bounds.h - r - 0.5;
      if (isSolid(layout, x, z)) return;
      const near = regions.filter((l) => distToRect(l.area, x, z) <= 17);
      assert.ok(near.some((l) => distToRect(l.area, x, z) === 0) || near.length >= 2, `${x}, ${z}`);
    }));
  });

  test("the Grass Field's river runs on into the Long Mere unbroken", () => {
    for (let z = -16.5; z > -28; z--) assert.ok(["water", "bridge"].includes(tileAt(layout, -0.5, z)!), `at ${z}`);
  });

  test("the harder a land, the more lands lie between it and the city", () => {
    const away = new Map<string, number>([["waking-hollow", 1]]);
    const links: (readonly [string, string])[] = [...WAYS, ["waking-hollow", "grass-field"], ["grass-field", "mistwood"], ["grass-field", "old-quarry"]];
    for (let i = 0; i < links.length; i++) for (const [a, b] of links) for (const [from, to] of [[a, b], [b, a]] as const) {
      const d = away.get(from);
      if (d !== undefined && d + 1 < (away.get(to) ?? Infinity)) away.set(to, d + 1);
    }
    assert.equal(away.size, regions.length - 2, "all but the two wards");
    for (const [id, d] of away) {
      const { enemySteps } = region(id);
      assert.ok(enemySteps <= d, `${id}: ${enemySteps} steps, ${d} lands out`);
      if (d <= 2) assert.ok(enemySteps <= 1, `${id} is next to the start`);
    }
  });

  test("nothing stands waiting right where you walk into a land", () => {
    for (const [a, b] of WAYS) for (const at of crossings(region(a).area, region(b).area)) for (const id of [a, b]) {
      if (!["fallow-orchard", "long-mere", "cairn-moor", "loomsend"].includes(id)) continue;
      for (const s of region(id).spawns) assert.ok(Math.hypot(s.at.x - at.x, s.at.z - at.z) > 8, `${id}'s ${s.enemy} by the way from ${a === id ? b : a}`);
    }
  });
});

describe("what was there before the new lands", () => {
  test("every pad is where a save bound to it wakes", () => {
    const pads = Object.fromEntries(regions.filter((r) => r.hasPad).map((r) => [r.id, [r.spawn.x, r.spawn.z]]));
    assert.deepEqual(pads, { ...pads, kingdom: pads[START_REGION], "waking-hollow": [-60, 0], "grass-field": [-12, -5], mistwood: [40, -1], "old-quarry": [-1, 27] });
  });

  test("every NPC stands in one of the old places", () => {
    const old = ["kingdom", "market-ward", "waking-hollow", "grass-field", "mistwood", "old-quarry"];
    for (const [id, npc] of Object.entries(NPCS)) for (const s of npc.stops) assert.ok(old.includes(s.region), id);
  });
});

describe("the new beasts", () => {
  const windups = (id: "old-tusker" | "cairn-wolf" | "pale-lurker") => {
    const { lunge, charge, pounce, slam } = ENEMIES[id].def.attacks;
    return [lunge?.windup, charge?.windup, charge?.danger?.windup, pounce?.windup, slam?.windup, slam?.danger?.windup, slam?.sweep?.windup]
      .filter((w): w is number => w !== undefined);
  };
  test("wind up as long as the kinds they share a body with, or longer, but for the pale lurker's quicker slam", () => {
    for (const [id, least] of [["old-tusker", 0.65], ["cairn-wolf", 0.6], ["pale-lurker", 0.75]] as const) {
      for (const w of windups(id)) assert.ok(w >= least, `${id}: ${w}`);
    }
  });

  test("each is met somewhere in the world", () => {
    for (const id of ["old-tusker", "cairn-wolf", "pale-lurker"]) assert.ok(WORLD.spawns.some((s) => s.enemy === id), id);
  });
});
