import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { NullEngine, Scene, type Mesh } from "@babylonjs/core";
import { waterMap } from "../../../src/modes/overworld/water.js";
import type { Prop } from "../../../src/visuals/overworld/scenery.js";
import { solidSpots } from "../../../src/visuals/overworld/solids/place.js";
import { buildChunk } from "../../../src/visuals/overworld/terrain.js";
import { holeOpenOf } from "../../../src/visuals/overworld/holePlugin.js";
import { terrainArt } from "../../../src/visuals/overworld/terrainArt.js";
import { stubCanvas } from "../../fixtures/canvas.js";
import { testMap } from "../../fixtures/map.js";

stubCanvas();

const OPEN = ["........", "........", "........", "........", "........", "........", "........", "........"];
const withRow = (i: number, row: string) => OPEN.map((r, k) => (k === i ? row : r));
const prop = (kind: Prop["kind"], x: number, z: number): Prop => ({ kind, x, y: 0, z, scale: 1 });

describe("solidSpots", () => {
  // Row 3 of an 8 × 8 test map is z 0 to 1; its column k is x k - 4.




  test("a fence tile joins its neighbouring fences, and stands at its tile's middle", () => {
    const map = testMap(withRow(3, "..|||..."));
    const { solids } = solidSpots(map, [prop("fence", -0.6, 0.45), prop("fence", -2.4, 0.6)]);
    assert.deepEqual(solids[0]!.ways, [[1, 0], [-1, 0]]);
    assert.deepEqual(solids[1]!.ways, [[1, 0]]);
    assert.equal(solids[0]!.at.x, -0.5);
    assert.equal(solids[0]!.at.z, 0.5);
  });
  test("a cart lies along the rails it stands on", () => {
    const tiles = OPEN.map((r, k) => (k >= 2 && k <= 4 ? `....${k === 3 ? "K" : ":"}...` : r));
    const { solids } = solidSpots(testMap(tiles), [prop("cart", 0.5, 0.5)]);
    const yaw = solids[0]!.at.yaw;
    // Its length (+x) turned to run north and south.
    assert.ok(Math.abs(Math.cos(yaw)) < 1e-9, `yaw ${yaw}`);
  });
  test("a crane's jib swings out over open ground, never into the wall beside it", () => {
    const tiles = OPEN.map((r, k) => (k === 3 ? "QQQQY..." : r));
    const { solids } = solidSpots(testMap(tiles), [prop("crane", 0.5, 0.5)]);
    const yaw = solids[0]!.at.yaw;
    assert.ok(Math.cos(yaw) > 0.99, `yaw ${yaw}`);
  });
  test("where it is, never the order props come in, sets how it's drawn: every player sees the same", () => {
    const map = testMap(withRow(3, "..##.Y.."));
    const props = [prop("ruin", -1.5, 0.5), prop("ruin", -0.5, 0.5), prop("crane", 1.5, 0.5), prop("rubble", 2.3, 2.7)];
    const once = solidSpots(map, props).solids, again = solidSpots(map, [...props].reverse()).solids.reverse();
    assert.deepEqual(again.map((s) => [s.at, s.seed, s.ways]), once.map((s) => [s.at, s.seed, s.ways]));
  });
  test("trees, rocks, bushes and plants stay sprites", () => {
    const kept = [prop("tree", 0, 0), prop("rock", 1, 1), prop("bush", 2, 2), prop("flowers", 3, 3), prop("tallGrass", 1, 2)];
    const { solids, rest } = solidSpots(testMap(OPEN), [...kept, prop("statue", 0.5, 0.5)]);
    assert.deepEqual(rest, kept);
    assert.equal(solids.length, 1);
  });
});

function drawn(tiles: string[]) {
  const scene = new Scene(new NullEngine()), map = testMap(tiles, "kingdom");
  const job = buildChunk(scene, map, waterMap(map), map.bounds, terrainArt(scene), []);
  let step = job.next();
  while (!step.done) step = job.next();
  return { scene, drawing: step.value, meshes: step.value.meshes as Mesh[] };
}

const SKY = { tintAt: () => {}, cardYaw: () => 0 } as never;

describe("a chunk's solid props", () => {
  test("a statue's figure is 3D, not a picture, and opens in one piece with its plinth", () => {
    const tiles = OPEN.map((r, k) => (k === 3 || k === 4 ? "...SS..." : r));
    const { scene, drawing, meshes } = drawn(tiles);
    assert.equal(meshes.some((m) => m.name.startsWith("props-prop-statue")), false, "the statue is still a picture");
    const figure = meshes.find((m) => m.name.startsWith("statue-"));
    assert.ok(figure, "no 3D statue");
    assert.ok(drawing.casters.some(([m]) => m === figure), "the figure casts no shadow");
    const plinth = meshes.find((m) => m.name.startsWith("building-"))!;
    // The camera south of the statue, the walker hidden just north of it.
    for (let i = 0; i < 60; i++) drawing.frame(1 / 30, { x: 0, y: 6, z: -8 }, { x: 0, y: 0, z: 1.6 }, SKY);
    assert.equal(holeOpenOf(figure), 1);
    assert.equal(holeOpenOf(plinth), 1);
    assert.equal(figure.visibility, 1, "the rest of it stays solid");
    for (let i = 0; i < 60; i++) drawing.frame(1 / 30, { x: 0, y: 6, z: -8 }, { x: 0, y: 0, z: -3 }, SKY);
    assert.equal(holeOpenOf(figure), 0);
    assert.equal(holeOpenOf(plinth), 0);
    scene.dispose();
  });
  test("fences, ruins, carts, cranes, shacks and rubble are one mesh a chunk however many there are", () => {
    const one = drawn(withRow(3, "...|...."));
    const many = drawn(OPEN.map((r, k) => (k === 1 ? ".|||.##." : k === 3 ? "...|...." : k === 5 ? ".|...|.." : r)));
    const solid = (d: ReturnType<typeof drawn>) => d.meshes.filter((m) => m.name.startsWith("solids-"));
    assert.equal(solid(one).length, 1);
    assert.equal(solid(many).length, 1);
    assert.equal(many.meshes.some((m) => /^props-prop-(fence|ruin)/.test(m.name)), false, "a fence or ruin still a picture");
    one.scene.dispose();
    many.scene.dispose();
  });
});
