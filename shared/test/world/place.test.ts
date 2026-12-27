import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { inArena, onMap, TILE_M, type FightPlace } from "../../src/index.js";

const near = (a: { x: number; z: number }, b: { x: number; z: number }) =>
  assert.ok(Math.hypot(a.x - b.x, a.z - b.z) < 1e-9, `${a.x},${a.z} is not ${b.x},${b.z}`);

describe("a fight's place on the map", () => {
  const north: FightPlace = { x: 10, z: -4, turnRad: 0 }, east: FightPlace = { ...north, turnRad: Math.PI / 2 };

  it("keeps north ahead when you looked north", () => near(inArena(north, { x: 10, z: 0 }), { x: 0, z: 4 * TILE_M }));

  it("puts what you looked at ahead, and what was on your right on your right", () => {
    near(inArena(east, { x: 13, z: -4 }), { x: 0, z: 3 * TILE_M });
    near(inArena(east, { x: 10, z: -7 }), { x: 3 * TILE_M, z: 0 });
  });

  it("goes there and back", () => {
    for (const turnRad of [0, 0.7, 2, 5]) near(onMap({ ...north, turnRad }, inArena({ ...north, turnRad }, { x: 3, z: 8 })), { x: 3, z: 8 });
  });
});
