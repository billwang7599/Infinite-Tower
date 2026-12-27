import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_HAIR, playerLook } from "@infinite-tower/shared";
import { chibiDraw } from "../../../src/visuals/characters.js";
import { SPRITE_PX } from "../../../src/gfx/grid.js";
import { WAYS } from "../../../src/gfx/views.js";
import { chibiAt, nextWay } from "../../../src/ui/components/turnabout.js";

const LOOK = playerLook(null);
const rows = (way: number, look = LOOK): string[][] => {
  const { width, height, rgba } = chibiAt(look, way);
  return Array.from({ length: height }, (_, y) => Array.from({ length: width }, (_, x) =>
    rgba.slice((y * width + x) * 4, (y * width + x + 1) * 4).join()));
};
const key = (picture: string[][]) => JSON.stringify(picture);

test("the preview goes all the way round, a different picture each way, the left ones the right's shape turned", () => {
  const seen: number[] = [];
  for (let way = 0, i = 0; i < WAYS; i++, way = nextWay(way)) seen.push(way);
  assert.equal(new Set(seen.map((way) => key(rows(way)))).size, WAYS);
  assert.equal(nextWay(seen.at(-1)!), seen[0]);
  for (const way of [1, 2, 3]) {
    // Only the shape: the strap across the chest stays on its own shoulder.
    const shape = rows(way).map((row) => row.map((c) => c.endsWith(",0")));
    assert.deepEqual(rows(WAYS - way).map((row) => row.map((c) => c.endsWith(",0"))), shape.map((row) => [...row].reverse()));
  }
});

test("it's turned the way the overworld draws it", () => {
  const side = rows(2), drawn = new Set<string>();
  chibiDraw(LOOK, "side")((x, y, w) => { drawn.add(`${x / w},${y / w}`); });
  const scale = side.length / SPRITE_PX;
  assert.ok(scale > 1);
  const shown = side.flatMap((row, y) => row.flatMap((c, x) => (c.endsWith(",0") ? [] : [`${x},${y}`])));
  assert.deepEqual(new Set(shown), drawn);
});

test("the preview shows the hair picked", () => {
  const girl = { name: "A", gender: "girl" } as const;
  assert.notDeepEqual(rows(0), rows(0, playerLook({ ...girl, hair: { ...DEFAULT_HAIR, color: "pink" } })));
  assert.notDeepEqual(rows(4), rows(4, playerLook({ ...girl, hair: { ...DEFAULT_HAIR, style: "long" } })));
});
