import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { clearTiles, distToRect, distXZ, regionAt, TILE_M, tileAt, TILES, type Vec2 } from "@infinite-tower/shared";
import { ARENA_RADIUS_M, fightArena, LANDMARK_SHIFT_TILES, MOST_SHIFT_TILES } from "../../../src/core/world/fightPlace.js";
import { WORLD } from "../../../src/core/world/index.js";
import { testWorld } from "../../fixtures/world.js";

const { layout } = WORLD;

describe("the place a fight is held", () => {
  it("is right where it began, on open ground", () => {
    const { place } = fightArena(testWorld({ campfires: [] }), { x: 4.5, z: 0.5 }, 0);
    assert.deepEqual(place, { x: 4.5, z: 0.5, turnRad: 0 });
  });

  it("is the same every time for the same spot", () => {
    const at = { x: -55, z: -42.5 };
    assert.deepEqual(fightArena(WORLD, at, 1), fightArena(WORLD, { ...at }, 1));
  });

  it("differs from spot to spot in one land", () => {
    const [a, b] = [{ x: -66.5, z: -30.5 }, { x: -44.5, z: -51.5 }].map((at) => fightArena(WORLD, at, 0));
    assert.equal(a!.theme, b!.theme);
    assert.notDeepEqual(a!.place, b!.place);
  });

  it("looks the way the player did", () => {
    assert.equal(fightArena(WORLD, { x: 0, z: -5 }, 1).place.turnRad, Math.PI / 2);
  });

  it("steps aside from what's built, by a little", () => {
    const walls = (x: number, z: number) => {
      let n = 0;
      const r = ARENA_RADIUS_M / TILE_M;
      for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) {
        if (Math.hypot(dx, dz) <= r && tileAt(layout, x + dx, z + dz) === "ruinWall") n++;
      }
      return n;
    };
    const at = { x: -55, z: -42.5 }, { place } = fightArena(WORLD, at, 0);
    assert.ok(walls(place.x, place.z) < walls(at.x, at.z) / 2, `${walls(place.x, place.z)} of ${walls(at.x, at.z)}`);
    assert.ok(distXZ(place, at) <= MOST_SHIFT_TILES + 1);
  });

  it("is found for every region, spawn and pad, in that spot's own land", () => {
    for (const region of WORLD.regions) {
      for (const at of [region.spawn, ...region.spawns.map((s) => s.at)]) {
        const { radius, theme, place } = fightArena(WORLD, at, region.view);
        assert.equal(radius, ARENA_RADIUS_M);
        assert.equal(theme, regionAt(layout, at.x, at.z).theme, region.id);
        assert.ok(tileAt(layout, place.x, place.z) !== null, region.id);
      }
    }
  });
  const LANDMARKED = WORLD.regions.filter((r) => r.landmarks.length > 0);
  /** Everywhere one can stand this near a region's landmark, every other tile. */
  const standsBy = (region: (typeof WORLD.regions)[number], tiles: number): Vec2[] => region.landmarks.flatMap((l) => {
    const all: Vec2[] = [];
    for (let x = l.x - tiles; x < l.x + l.w + tiles; x += 2) for (let z = l.z - tiles; z < l.z + l.h + tiles; z += 2) {
      const at = { x: x + 0.5, z: z + 0.5 }, kind = tileAt(layout, at.x, at.z);
      if (kind && !TILES[kind].solid && regionAt(layout, at.x, at.z).id === region.id) all.push(at);
    }
    return all;
  });

  it("knows the four landmarks a fight would have cleared away, each on something solid", () => {
    assert.deepEqual(LANDMARKED.map((r) => r.id).sort(), ["cairn-moor", "kingdom", "long-mere", "market-ward"]);
    for (const { id, landmarks } of LANDMARKED) for (const l of landmarks) {
      let solid = 0;
      for (let x = l.x; x < l.x + l.w; x++) for (let z = l.z; z < l.z + l.h; z++) {
        const kind = tileAt(layout, x + 0.5, z + 0.5)!;
        if (TILES[kind].solid && kind !== "water") solid++;
      }
      assert.ok(solid >= 4, `${id}: ${solid}`);
    }
  });

  it("leaves a landmark whole wherever by it the fight begins, in its land, no further than it must", () => {
    for (const region of LANDMARKED) for (const at of standsBy(region, 10)) {
      const { place } = fightArena(WORLD, at, 0), where = `${region.id} ${at.x},${at.z}`;
      for (const l of region.landmarks) assert.ok(distToRect(l, place.x, place.z) >= clearTiles(ARENA_RADIUS_M), where);
      assert.equal(regionAt(layout, place.x, place.z).id, region.id, where);
      assert.ok(!TILES[tileAt(layout, place.x, place.z)!].solid, where);
      assert.ok(distXZ(place, at) <= LANDMARK_SHIFT_TILES + 1, where);
    }
  });

  it("looks towards a landmark it's by, turned no more than it needs", () => {
    const market = WORLD.regions.find((r) => r.id === "market-ward")!, [fountain] = market.landmarks;
    const mid = { x: fountain!.x + fountain!.w / 2, z: fountain!.z + fountain!.h / 2 };
    for (const turns of [0, 1, 2, 3]) {
      const { place } = fightArena(WORLD, { x: mid.x + 0.5, z: fountain!.z - 1.5 }, turns);
      const off = Math.atan2(mid.x - place.x, mid.z - place.z) - place.turnRad;
      assert.ok(Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) <= 0.41, `looking ${turns}: ${off}`);
    }
    // Already walking towards it: the ring steps back from it, and the look stays.
    assert.equal(fightArena(WORLD, { x: mid.x, z: fountain!.z - 1.5 }, 0).place.turnRad, 0);
  });

  it("keeps off the crag by the moor's west edge without turning to it", () => {
    const at = { x: 30.5, z: 44.5 }, { place } = fightArena(WORLD, at, 3);
    assert.ok(place.x - 22 >= clearTiles(ARENA_RADIUS_M));
    assert.equal(fightArena(WORLD, { x: 26.5, z: 44.5 }, 2).place.turnRad, Math.PI);
  });

  it("is never held where one couldn't have walked", () => {
    // A field split by a wall of water: the open half past it would lose less.
    const tiles = Array.from({ length: 20 }, () => "T.T.T.T.T.T.T.T.T.T~" + ".".repeat(20));
    const world = testWorld({ tiles, campfires: [], spawns: [] });
    assert.ok(fightArena(world, { x: -4.5, z: 0.5 }, 0).place.x < -0.9);
  });
});
