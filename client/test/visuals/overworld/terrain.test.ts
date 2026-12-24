import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { NullEngine, Scene, type AbstractMesh, type Mesh } from "@babylonjs/core";
import type { Sky } from "../../../src/visuals/sky/sky.js";
import { castsFromFarSide } from "../../../src/visuals/sky/backFaceCasters.js";
import { castsSunk } from "../../../src/visuals/sky/sunkCasters.js";
import { holeOpenOf, holeWideOf } from "../../../src/visuals/overworld/holePlugin.js";
import type { ModelName } from "../../../src/visuals/models/catalog.js";
import { loadModels, modelFrom } from "../../../src/visuals/models/load.js";
import { MODEL_PROPS, SMOOTH_MODEL_PROPS } from "../../../src/visuals/overworld/sceneryModels.js";
import { waterMap } from "../../../src/modes/overworld/water.js";
import { hidingTrees } from "../../../src/visuals/overworld/sceneryDrawn.js";
import { buildChunk } from "../../../src/visuals/overworld/terrain.js";
import { terrainArt } from "../../../src/visuals/overworld/terrainArt.js";
import { stubCanvas } from "../../fixtures/canvas.js";
import { testMap } from "../../fixtures/map.js";

stubCanvas();

function meshesOf(tiles: string[]) {
  const scene = new Scene(new NullEngine()), map = testMap(tiles, "kingdom");
  const job = buildChunk(scene, map, waterMap(map), map.bounds, terrainArt(scene), []);
  let step = job.next();
  while (!step.done) step = job.next();
  const counts = { meshes: step.value.meshes.length, casters: step.value.casters.length };
  scene.dispose();
  return counts;
}

describe("a chunk's meshes", () => {
  test("the ground and its ledges cast from their far side, so a low moon never streaks the ground with its own shadow", () => {
    const scene = new Scene(new NullEngine()), map = testMap(["........", "........", "...L....", "........", "........", "........", "........", "........"], "kingdom");
    const job = buildChunk(scene, map, waterMap(map), map.bounds, terrainArt(scene), []);
    let step = job.next();
    while (!step.done) step = job.next();
    const ground = step.value.casters.map(([m]) => m).filter((m) => /^(chunk-ground|ledge)-/.test(m.name));
    assert.ok(ground.length >= 2, `ground casters: ${ground.map((m) => m.name).join(" ")}`);
    for (const m of ground) assert.ok(castsFromFarSide(m), `${m.name} casts from its lit side`);
    scene.dispose();
  });

  test("a building casts sunk into itself, so a low moon never streaks its flat tops, and from both sides, so no sun gets in at its foot", () => {
    const scene = new Scene(new NullEngine()), map = testMap(["........", "........", "........", "...SS...", "...SS...", "........", "........", "........"], "kingdom");
    const job = buildChunk(scene, map, waterMap(map), map.bounds, terrainArt(scene), []);
    let step = job.next();
    while (!step.done) step = job.next();
    const built = step.value.casters.map(([m]) => m).filter((m) => m.name.startsWith("building-"));
    assert.ok(built.length > 0, "no building");
    for (const m of built) {
      assert.ok(castsSunk(m), `${m.name} casts from its very surface`);
      assert.ok(!castsFromFarSide(m), `${m.name} casts from its far side only`);
    }
    scene.dispose();
  });

  test("its lamp posts are one mesh, so more of them cost no more meshes or shadow casters", () => {
    const one = meshesOf(["........", "........", "...L....", "........", "........", "........", "........", "........"]);
    const four = meshesOf(["........", ".L....L.", "...L....", "........", "........", ".L......", "........", "........"]);
    assert.deepEqual(four, one);
  });
});

const PUBLIC = fileURLToPath(new URL("../../../public/models/", import.meta.url));

async function drawnWithModels(tiles: string[], theme: "grass-field" | "kingdom" = "grass-field") {
  const scene = new Scene(new NullEngine()), map = testMap(tiles, theme);
  const names = [...new Set([...[MODEL_PROPS, SMOOTH_MODEL_PROPS].flatMap((t) => Object.values(t).flatMap((p) => p.models)), "forge", "anvil"])] as ModelName[];
  const parts = await loadModels(scene, names, 10_000,
    (s, name) => modelFrom(s, new Uint8Array(readFileSync(`${PUBLIC}${name}.glb`))));
  const job = buildChunk(scene, map, waterMap(map), map.bounds, terrainArt(scene), [], { parts, toon: null, hiding: hidingTrees(parts) });
  let step = job.next();
  while (!step.done) step = job.next();
  const meshes = step.value.meshes as Mesh[];
  const models = (prefix: string) => meshes.filter((m) => m.name.startsWith(prefix));
  return { meshes, models, casters: step.value.casters.map(([m]) => m), scene, drawing: step.value };
}

describe("a chunk's scenery models", () => {
  const OPEN = ["........", "........", "........", "........", "........", "........", "........", "........"];

  test("every tree tile stands one tree model, and its picture is gone", async () => {
    const tiles = OPEN.map((row, i) => (i === 2 ? "T.T..T.." : i === 5 ? ".....o.." : row));
    const { meshes, models, casters, scene } = await drawnWithModels(tiles);
    // The smooth look's own models where it's drawn, the old ones elsewhere: either way one tree a tile.
    const trees = [MODEL_PROPS, SMOOTH_MODEL_PROPS].flatMap((t) => t.tree!.models.concat(t.pine!.models));
    const trunks = meshes.filter((m) => trees.some((t) => m.name.startsWith(`${t}-`)) && /bark/.test(m.material?.name ?? ""));
    assert.equal(trunks.reduce((n, m) => n + m.thinInstanceCount, 0), 3);
    assert.ok(models("rock-").length > 0, "no rock");
    assert.equal(meshes.some((m) => /^props-prop-(tree|pine|rock)/.test(m.name)), false, "a tree or rock still a sprite");
    for (const m of trunks) assert.ok(casters.includes(m), `${m.name} casts no shadow`);
    scene.dispose();
  });

  test("a tree between the camera and the walker opens round them, and shuts once they're clear; the rest never open", async () => {
    // A tree on the tile at x -1..0, z -1..0; the camera up and behind (+z).
    const tiles = OPEN.map((row, i) => (i === 3 ? "...T...." : row));
    const { meshes, drawing, scene } = await drawnWithModels(tiles);
    const trees = [MODEL_PROPS, SMOOTH_MODEL_PROPS].flatMap((t) => t.tree!.models);
    const tree = meshes.filter((m) => trees.some((t) => m.name.startsWith(`${t}-`)));
    assert.ok(tree.length > 0, "no tree model");
    const eye = { x: -0.5, y: 8, z: 10 }, sky = skyStub(), step = (feet: { x: number; y: number; z: number }) => {
      for (let t = 0; t < 1; t += 1 / 60) drawing.frame(1 / 60, eye, feet, sky);
    };
    step({ x: -0.5, y: 0, z: -2.5 });
    for (const m of tree) assert.equal(holeOpenOf(m), 1, `${m.name} shut with the walker behind it`);
    for (const m of meshes.filter((m) => !tree.includes(m))) assert.equal(holeOpenOf(m), 0, `${m.name} opened`);
    step({ x: -0.5, y: 0, z: 2 });
    step({ x: -0.5, y: 0, z: 2 });
    for (const m of meshes) assert.equal(holeOpenOf(m), 0, `${m.name} left open`);
    scene.dispose();
  });

  test("Highmere's forge run is a forge and an anvil, not the old hearth", async () => {
    const tiles = OPEN.map((row, i) => (i >= 2 && i < 5 ? ";;;A;;;;" : row.replace(/\./g, ";")));
    const { models, meshes, scene } = await drawnWithModels(tiles, "kingdom");
    assert.ok(models("forge-").length > 0 && models("anvil-").length > 0);
    assert.equal(meshes.some((m) => /embers/.test(m.name)), false, "the old embers still drawn");
    scene.dispose();
  });
});

describe("a building in the way of the walker", () => {
  // A city wall across the chunk (z -2..-1), a statue on its plinth to the side; the camera up and behind (+z).
  const tiles = ["........", "........", "........", "...S....", "........", "WWWWWWWW", "........", "........"];
  const eye = { x: 0.5, y: 8, z: 10 }, behind = { x: 0.5, y: 0, z: -3 }, clear = { x: 0.5, y: 0, z: 2 };

  function chunk() {
    const scene = new Scene(new NullEngine()), map = testMap(tiles, "kingdom");
    const job = buildChunk(scene, map, waterMap(map), map.bounds, terrainArt(scene), []);
    let step = job.next();
    while (!step.done) step = job.next();
    return { scene, drawing: step.value };
  }
  const midZ = (m: AbstractMesh) => m.getBoundingInfo().boundingBox.centerWorld.z;
  const walls = (meshes: readonly AbstractMesh[]) =>
    meshes.filter((m) => m.name.startsWith("building-") && midZ(m) > -2.1 && midZ(m) < -0.9);
  const run = (frame: (dt: number) => void, seconds: number) => { for (let t = 0; t < seconds; t += 1 / 60) frame(1 / 60); };

  test("a wall never opens: the camera makes room for it instead", () => {
    const { scene, drawing } = chunk();
    run((dt) => drawing.frame(dt, eye, behind, skyStub()), 1);
    assert.ok(walls(drawing.meshes).length > 0);
    for (const m of drawing.meshes) assert.equal(holeOpenOf(m), 0, m.name);
    assert.deepEqual(drawing.solids.map((s) => s.rect), [{ x: -4, z: -2, w: 8, h: 1 }]);
    scene.dispose();
  });

  test("a statue that hides them opens, and stays opaque: drawn whole, never blended", () => {
    const { scene, drawing } = chunk();
    run((dt) => drawing.frame(dt, { x: -0.5, y: 6, z: 9 }, { x: -0.5, y: 0, z: -0.5 }, skyStub()), 1);
    assert.ok(drawing.meshes.some((m) => holeOpenOf(m) === 1));
    for (const m of drawing.meshes) {
      assert.equal(m.visibility, 1, `${m.name} faded`);
      assert.equal(m.material?.needAlphaBlendingForMesh(m) ?? false, m.material?.needAlphaBlending() ?? false,
        `${m.name} moved to the see-through pass`);
    }
    scene.dispose();
  });

  test("shuts all the way once they're clear, leaving every part exactly as it was", () => {
    const { scene, drawing } = chunk();
    const sky = skyStub();
    const blendedBefore = drawing.meshes.map((m) => m.material?.needAlphaBlendingForMesh(m) ?? false);
    run((dt) => drawing.frame(dt, { x: -0.5, y: 6, z: 9 }, { x: -0.5, y: 0, z: -0.5 }, sky), 1);
    run((dt) => drawing.frame(dt, eye, clear, sky), 2);
    for (const m of drawing.meshes) {
      assert.equal(holeOpenOf(m), 0, m.name);
      assert.equal(m.visibility, 1, `${m.name} left at ${m.visibility}`);
    }
    assert.deepEqual(drawing.meshes.map((m) => m.material?.needAlphaBlendingForMesh(m) ?? false), blendedBefore);
    scene.dispose();
  });

  test("nothing opens while they're in plain sight", () => {
    const { scene, drawing } = chunk();
    run((dt) => drawing.frame(dt, eye, clear, skyStub()), 1);
    for (const m of drawing.meshes) assert.equal(holeOpenOf(m), 0, m.name);
    scene.dispose();
  });

  test("with the camera inside a wall, the wall opens wide, and shuts exactly once the camera is out", () => {
    const { scene, drawing } = chunk();
    const sky = skyStub();
    const inWall = { x: 0.5, y: 0.5, z: -1.5 };
    run((dt) => drawing.frame(dt, inWall, clear, sky), 1);
    for (const m of walls(drawing.meshes)) {
      assert.equal(holeOpenOf(m), 1, m.name);
      assert.equal(holeWideOf(m), 1, m.name);
    }
    run((dt) => drawing.frame(dt, eye, clear, sky), 2);
    for (const m of drawing.meshes) {
      assert.equal(holeOpenOf(m), 0, m.name);
      assert.equal(holeWideOf(m), 0, m.name);
    }
    scene.dispose();
  });

  test("the statue opens with its plinth when it hides them", () => {
    const { scene, drawing } = chunk();
    // The statue at about (-0.5, 0.5): the walker just past it from the camera.
    run((dt) => drawing.frame(dt, { x: -0.5, y: 6, z: 9 }, { x: -0.5, y: 0, z: -0.5 }, skyStub()), 1);
    const statue = drawing.meshes.filter((m) => /statue/.test(m.name));
    assert.ok(statue.length > 0, "no statue drawn");
    for (const m of statue) assert.equal(holeOpenOf(m), 1, m.name);
    scene.dispose();
  });
});

function skyStub(): Sky {
  return { tintAt: (_: unknown, out: { r: number; g: number; b: number }) => { out.r = out.g = out.b = 1; }, cardYaw: () => 0 } as unknown as Sky;
}
