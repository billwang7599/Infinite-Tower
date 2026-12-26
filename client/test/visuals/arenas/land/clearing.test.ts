import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { chunksNear, distToRect, tileAt, TILES } from "@infinite-tower/shared";
import { WORLD } from "../../../../../server/src/core/world/index.js";
import { fightArena } from "../../../../../server/src/core/world/fightPlace.js";
import { clearing } from "../../../../src/visuals/arenas/land/clearing.js";
import { testMap } from "../../../fixtures/map.js";

const { layout } = WORLD, RING = 8.75;
/** Every place a fight can start of itself: each spawn, and each region's pad. */
const PLACES = WORLD.regions.flatMap((r) => [r.spawn, ...r.spawns.map((s) => s.at)].map((at) => ({ id: r.id, at: fightArena(layout, at, r.view).place })));

describe("a fight's ring cleared out of the land", () => {
  test("nothing solid is left in it, wherever in the world it is", () => {
    for (const { id, at } of PLACES) {
      const { map, scenery, landmarks } = clearing(layout, at, RING);
      for (let x = Math.floor(at.x - RING); x < at.x + RING; x++) {
        for (let z = Math.floor(at.z - RING); z < at.z + RING; z++) {
          if (distToRect({ x, z, w: 1, h: 1 }, at.x, at.z) >= RING) continue;
          const kind = tileAt(map, x + 0.5, z + 0.5);
          assert.ok(kind && !TILES[kind].solid, `${kind} at ${x},${z} in ${id}`);
        }
      }
      for (const chunk of chunksNear(map.bounds, at.x, at.z, 20)) {
        for (const l of scenery(chunk).ledges) assert.ok(l.topY <= 0 || distToRect(l.rect, at.x, at.z) >= RING, `${l.look} in ${id}`);
        for (const l of landmarks(chunk)) assert.ok(distToRect(l.block.rect, at.x, at.z) >= RING, `a landmark in ${id}`);
      }
    }
  });

  test("all else is where it was, tile for tile", () => {
    for (const { id, at } of PLACES) {
      const { map } = clearing(layout, at, RING);
      for (let x = Math.floor(at.x) - 40; x < at.x + 40; x++) for (let z = Math.floor(at.z) - 40; z < at.z + 40; z++) {
        const was = tileAt(layout, x + 0.5, z + 0.5), is = tileAt(map, x + 0.5, z + 0.5);
        if (was !== is) assert.ok(distToRect({ x, z, w: 1, h: 1 }, at.x, at.z) < RING + 12, `${was} is ${is} at ${x},${z} in ${id}`);
      }
    }
  });

  test("the world's own map is never touched", () => {
    const before = [...layout.tiles];
    for (const { at } of PLACES) clearing(layout, at, RING);
    assert.deepEqual(layout.tiles, before);
  });

  test("a tree at the edge goes with its crown, one past it stays", () => {
    const row = ".".repeat(40), at = { x: 0.5, z: 0.5 }, rows = Array.from({ length: 40 }, () => row);
    const map = testMap(rows, "grass-field"), { bounds } = map;
    const put = (x: number) => { const r = bounds.z + bounds.h - 1; rows[r] = rows[r]!.slice(0, x - bounds.x) + TILES.tree.char + rows[r]!.slice(x - bounds.x + 1); };
    put(9);
    put(12);
    const { map: cleared } = clearing({ ...map, tiles: rows }, at, RING);
    assert.equal(tileAt(cleared, 9.5, 0.5), "grass");
    assert.equal(tileAt(cleared, 12.5, 0.5), "tree");
  });

  test("only ground by what went is painted again", () => {
    const rows = Array.from({ length: 48 }, () => ".".repeat(48)), map = testMap(rows, "grass-field");
    const { otherwise } = clearing(map, { x: 0.5, z: 0.5 }, RING);
    for (const chunk of chunksNear(map.bounds, 0, 0, 20)) assert.deepEqual(otherwise(chunk), []);
  });
});
