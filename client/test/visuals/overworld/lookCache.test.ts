import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { LookCache } from "../../../src/visuals/overworld/lookCache.js";
import { PAINT_AHEAD_GAP_MS, Pictures } from "../../../src/visuals/overworld/pictures.js";

function setUp(keepUnused: number) {
  const alive = new Set<string>(), painted: string[] = [];
  const cache = new LookCache<string>((picture) => { alive.delete(picture); }, keepUnused);
  const make = (key: string) => () => {
    const paint = (view: string) => () => { painted.push(`${key} ${view}`); alive.add(`${key} ${view}`); return `${key} ${view}`; };
    return new Pictures({ side: paint("side"), front: paint("front") });
  };
  const wear = (key: string) => cache.take(key, make(key)).of("side", 1);
  return { alive, painted, cache, make, wear };
}

describe("the crowd's pictures", () => {
  test("everyone alike shares one drawing, drawn once", (t) => {
    t.mock.timers.enable({ apis: ["setTimeout"] });
    const { painted, wear } = setUp(0);
    for (let i = 0; i < 20; i++) wear("bob red");
    t.mock.timers.tick(PAINT_AHEAD_GAP_MS * 10);
    assert.deepEqual(painted, ["bob red side", "bob red front"]);
  });

  test("one nobody wears any more is kept a while, the longest unused dropped first", () => {
    const { alive, painted, cache, wear } = setUp(2);
    for (const key of ["a", "b", "c"]) { wear(key); cache.release(key); }
    assert.deepEqual([...alive], ["b side", "c side"]);
    wear("b");
    assert.equal(painted.length, 3, "b wasn't drawn again");
    cache.release("b");
    wear("d");
    cache.release("d");
    assert.deepEqual([...alive], ["b side", "d side"]);
  });

  test("one still worn is never dropped, however many come and go", () => {
    const { alive, cache, wear } = setUp(1);
    wear("mine");
    wear("mine");
    cache.release("mine");
    for (let i = 0; i < 50; i++) { wear(`passer-by ${i}`); cache.release(`passer-by ${i}`); }
    assert.deepEqual([...alive], ["mine side", "passer-by 49 side"]);
  });

  test("views still waiting to be painted aren't, once it's dropped", (t) => {
    t.mock.timers.enable({ apis: ["setTimeout"] });
    const { alive, cache, wear } = setUp(0);
    wear("gone");
    cache.release("gone");
    t.mock.timers.tick(PAINT_AHEAD_GAP_MS * 10);
    assert.equal(alive.size, 0);
  });
});
