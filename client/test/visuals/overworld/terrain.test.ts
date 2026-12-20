import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { NullEngine, Scene, type Mesh } from "@babylonjs/core";
import type { ModelName } from "../../../src/visuals/models/catalog.js";
import { loadModels, modelFrom } from "../../../src/visuals/models/load.js";
import { MODEL_PROPS } from "../../../src/visuals/overworld/sceneryModels.js";
import { waterMap } from "../../../src/modes/overworld/water.js";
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
  test("its lamp posts are one mesh, so more of them cost no more meshes or shadow casters", () => {
    const one = meshesOf(["........", "........", "...L....", "........", "........", "........", "........", "........"]);
    const four = meshesOf(["........", ".L....L.", "...L....", "........", "........", ".L......", "........", "........"]);
    assert.deepEqual(four, one);
  });
});

const PUBLIC = fileURLToPath(new URL("../../../public/models/", import.meta.url));

async function drawnWithModels(tiles: string[], theme: "grass-field" | "kingdom" = "grass-field") {
  const scene = new Scene(new NullEngine()), map = testMap(tiles, theme);
  const names = [...new Set([...Object.values(MODEL_PROPS).flatMap((p) => p.models), "forge", "anvil"])] as ModelName[];
  const parts = await loadModels(scene, names, 10_000,
    (s, name) => modelFrom(s, new Uint8Array(readFileSync(`${PUBLIC}${name}.glb`))));
  const job = buildChunk(scene, map, waterMap(map), map.bounds, terrainArt(scene), [], { parts, toon: null });
  let step = job.next();
  while (!step.done) step = job.next();
  const meshes = step.value.meshes as Mesh[];
  const models = (prefix: string) => meshes.filter((m) => m.name.startsWith(prefix));
  return { meshes, models, casters: step.value.casters.map(([m]) => m), scene };
}

describe("a chunk's scenery models", () => {
  const OPEN = ["........", "........", "........", "........", "........", "........", "........", "........"];

  test("every tree tile stands one tree model, and its picture is gone", async () => {
    const tiles = OPEN.map((row, i) => (i === 2 ? "T.T..T.." : i === 5 ? ".....o.." : row));
    const { meshes, models, casters, scene } = await drawnWithModels(tiles);
    const trees = MODEL_PROPS.tree!.models.concat(MODEL_PROPS.pine!.models);
    const trunks = meshes.filter((m) => trees.some((t) => m.name.startsWith(`${t}-`)) && /bark/.test(m.material?.name ?? ""));
    assert.equal(trunks.reduce((n, m) => n + m.thinInstanceCount, 0), 3);
    assert.ok(models("rock-").length > 0, "no rock");
    assert.equal(meshes.some((m) => /^props-prop-(tree|pine|rock)/.test(m.name)), false, "a tree or rock still a sprite");
    for (const m of trunks) assert.ok(casters.includes(m), `${m.name} casts no shadow`);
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
