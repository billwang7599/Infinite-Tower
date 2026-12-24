import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { NullEngine, Scene } from "@babylonjs/core";
import { chunksNear, chunkKey, CHUNK_TILES, type Rect } from "@infinite-tower/shared";
import type { OverworldState } from "../../../src/modes/overworld/components.js";
import { FAR, farCell, groundColor, hillY, rangeAt, rangeColor } from "../../../src/visuals/overworld/farLand.js";
import { farLand } from "../../../src/visuals/overworld/farLandDrawn.js";
import { addBox, addPine, addRoof, addRoundTree, emptyShape, type Shape } from "../../../src/visuals/overworld/farShape.js";
import { testMap } from "../../fixtures/map.js";

const RED = [1, 0, 0] as const, GREY = [0.5, 0.5, 0.5] as const;
const blank = Array.from({ length: 32 }, () => ".".repeat(32));
const map = testMap(["T" + ".".repeat(31), ...blank.slice(1, 20), ...Array.from({ length: 12 }, () => "WWWW" + ".".repeat(28))]);
const highest = (s: Shape) => Math.max(...s.positions.filter((_, k) => k % 3 === 1));

/** Every triangle's front, by Babylon's clockwise rule, is on the side its corners' normals point to. */
function facesOut(s: Shape): boolean {
  const at = (i: number, from: number[]) => from.slice(3 * i, 3 * i + 3) as [number, number, number];
  for (let k = 0; k < s.indices.length; k += 3) {
    const [a, b, c] = [0, 1, 2].map((j) => at(s.indices[k + j]!, s.positions)) as unknown as [number[], number[], number[]];
    const u = b.map((v, j) => v - a[j]!), v = c.map((w, j) => w - a[j]!);
    const cross = [u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!];
    const normal = [0, 1, 2].map((j) => [0, 1, 2].reduce((n, q) => n + at(s.indices[k + q]!, s.normals)[j]!, 0));
    if (cross.reduce((n, w, j) => n + w * normal[j]!, 0) > 1e-6) return false;
  }
  return true;
}

describe("the far land's shapes", () => {
  test("face outward, so none is seen from inside", () => {
    const tree = { x: 0, y: 0, z: 0, halfWidth: 1, height: 3, turn: 0.4 }, rect = { x: 0, z: 0, w: 4, h: 6 };
    const shapes: ((s: Shape) => void)[] = [
      (s) => addBox(s, rect, 0, 3, RED, GREY), (s) => addRoof(s, rect, "x", 2, 4, RED, GREY), (s) => addRoof(s, rect, "z", 2, 4, RED, GREY),
      (s) => addRoundTree(s, tree, RED, GREY), (s) => addPine(s, tree, RED, GREY),
    ];
    shapes.forEach((add, i) => { const s = emptyShape(); add(s); assert.ok(s.indices.length > 0 && facesOut(s), `${i}`); });
  });
});

describe("the far land", () => {
  test("is flat by the places there are and rolls up into hills past them", () => {
    for (const x of [-16, 0, 16, 30]) assert.equal(hillY(map, x, 0), FAR.groundY);
    assert.ok(hillY(map, 16 + FAR.hillsFromTiles + FAR.hillsOverTiles, 0) > 2);
    for (let x = 16; x < 300; x += 1) assert.ok(Math.abs(hillY(map, x + 1, 5) - hillY(map, x, 5)) < 0.6, `a cliff at ${x}`);
  });

  test("shows the world's walls and trees where its tiles are known, and only guesses at none where they aren't", () => {
    const north: Rect = { x: -16, z: 0, w: 16, h: 16 }, south: Rect = { x: -16, z: -16, w: 16, h: 16 };
    assert.ok(highest(farCell(map, south, true, 0)) > 3, "the wall");
    assert.ok(highest(farCell(map, north, true, 0)) > 1.5, "the tree");
    assert.ok(highest(farCell(map, south, false, 0)) <= 0, "not sent yet");
  });

  test("draws the same land each time", () => {
    const wild: Rect = { x: 64, z: 0, w: 16, h: 16 };
    assert.deepEqual(farCell(map, wild, false, 1), farCell(map, wild, false, 1));
    assert.ok(farCell(map, wild, false, 1).positions.every(Number.isFinite));
  });

  test("grass by a grass field, and a horizon that closes on itself in the air's colour", () => {
    const [r, g, b] = groundColor(map, 60, 0);
    assert.ok(g! > r! && g! > b!);
    assert.ok(Math.abs(rangeAt(0) - rangeAt(Math.PI * 2)) < 1e-9);
    const hills = rangeColor([0.8, 0.8, 0.8]);
    assert.ok(hills.every((c) => c > 0.6 && c < 0.8));
  });

  test("leaves out the squares whose chunks are drawn whole, and puts them back", () => {
    const scene = new Scene(new NullEngine()), keys = new Set(chunksNear(map.bounds, 0, 0, Infinity).map((r) => chunkKey(r.x, r.z)));
    const land = farLand(scene, { map, held: { keys } } as unknown as OverworldState);
    const eye = { x: 0, y: 5, z: 0 }, count = () => scene.meshes.reduce((n, m) => n + m.getTotalIndices(), 0);
    const settle = (whole: (k: string) => boolean) => { for (let i = 0; i < 80; i++) land.frame(eye, whole, 1000); return count(); };
    const all = settle(() => false), some = settle((k) => k === chunkKey(-16, -16) || k === chunkKey(0, CHUNK_TILES * -1));
    assert.ok(some < all, `${some} of ${all}`);
    assert.equal(settle(() => false), all);
    land.dispose();
    assert.equal(scene.meshes.length, 0);
    scene.dispose();
  });
});
