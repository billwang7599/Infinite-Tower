import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { distXZ, regionAt, TILE_M, tileAt } from "@infinite-tower/shared";
import { ARENA_RADIUS_M, fightArena, MOST_SHIFT_TILES } from "../../../src/core/world/fightPlace.js";
import { WORLD } from "../../../src/core/world/index.js";
import { testWorld } from "../../fixtures/world.js";

const { layout } = WORLD;

describe("the place a fight is held", () => {
  it("is right where it began, on open ground", () => {
    const { place } = fightArena(testWorld({ campfires: [] }).layout, { x: 4.5, z: 0.5 }, 0);
    assert.deepEqual(place, { x: 4.5, z: 0.5, turnRad: 0 });
  });

  it("is the same every time for the same spot", () => {
    const at = { x: -55, z: -42.5 };
    assert.deepEqual(fightArena(layout, at, 1), fightArena(layout, { ...at }, 1));
  });

  it("differs from spot to spot in one land", () => {
    const [a, b] = [{ x: -66.5, z: -30.5 }, { x: -44.5, z: -51.5 }].map((at) => fightArena(layout, at, 0));
    assert.equal(a!.theme, b!.theme);
    assert.notDeepEqual(a!.place, b!.place);
  });

  it("looks the way the player did", () => {
    assert.equal(fightArena(layout, { x: 0, z: -5 }, 1).place.turnRad, Math.PI / 2);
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
    const at = { x: -55, z: -42.5 }, { place } = fightArena(layout, at, 0);
    assert.ok(walls(place.x, place.z) < walls(at.x, at.z) / 2, `${walls(place.x, place.z)} of ${walls(at.x, at.z)}`);
    assert.ok(distXZ(place, at) <= MOST_SHIFT_TILES + 1);
  });

  it("is found for every region, spawn and pad, in that spot's own land", () => {
    for (const region of WORLD.regions) {
      for (const at of [region.spawn, ...region.spawns.map((s) => s.at)]) {
        const { radius, theme, place } = fightArena(layout, at, region.view);
        assert.equal(radius, ARENA_RADIUS_M);
        assert.equal(theme, regionAt(layout, at.x, at.z).theme, region.id);
        assert.ok(tileAt(layout, place.x, place.z) !== null, region.id);
      }
    }
  });
});
