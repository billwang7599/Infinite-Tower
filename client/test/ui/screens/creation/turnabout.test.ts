import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_HAIR, playerLook } from "@infinite-tower/shared";
import { CHIBI_PX, drawChibiAt, nextWay, WAYS_ROUND } from "../../../../src/ui/screens/creation/turnabout.js";

function pictureAt(way: number, look = playerLook(null)): string {
  const cells = Array<string>(CHIBI_PX * CHIBI_PX).fill(".");
  drawChibiAt(look, way, (x, y, w, h, color) => {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) cells[(y + j) * CHIBI_PX + x + i] = color;
  });
  return cells.join(",");
}
const flipped = (picture: string) => {
  const cells = picture.split(",");
  return cells.map((_, i) => cells[(Math.floor(i / CHIBI_PX) + 1) * CHIBI_PX - 1 - (i % CHIBI_PX)]).join(",");
};

test("the preview goes all the way round, a different picture each way, the left ones mirroring the right", () => {
  const seen: number[] = [];
  for (let way = 0, i = 0; i < WAYS_ROUND; i++, way = nextWay(way)) seen.push(way);
  assert.equal(new Set(seen.map((way) => pictureAt(way))).size, 8);
  assert.equal(nextWay(seen.at(-1)!), seen[0]);
  for (const way of [1, 2, 3]) assert.equal(pictureAt(WAYS_ROUND - way), flipped(pictureAt(way)));
});

test("the preview shows the hair picked", () => {
  const girl = { name: "A", gender: "girl" } as const;
  assert.notEqual(pictureAt(0), pictureAt(0, playerLook({ ...girl, hair: { ...DEFAULT_HAIR, color: "pink" } })));
  assert.notEqual(pictureAt(4), pictureAt(4, playerLook({ ...girl, hair: { ...DEFAULT_HAIR, style: "long" } })));
});
