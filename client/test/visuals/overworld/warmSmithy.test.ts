import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { NullEngine, Scene, type Mesh } from "@babylonjs/core";
import { loadModels, modelFrom } from "../../../src/visuals/models/load.js";
import { warmSmithy } from "../../../src/visuals/overworld/warmSmithy.js";
import { stubCanvas } from "../../fixtures/canvas.js";

stubCanvas();
const PUBLIC = fileURLToPath(new URL("../../../public/models/", import.meta.url));

// The first walk past the fountain built these in the frames they came into view, a stall of up to 0.2 s in Firefox.
test("the smithy's shaders are asked for behind the title, as a chunk will draw them, and nothing of it is drawn", async () => {
  const scene = new Scene(new NullEngine());
  const parts = await loadModels(scene, ["forge", "anvil"], 10_000,
    (s, name) => modelFrom(s, new Uint8Array(readFileSync(`${PUBLIC}${name}.glb`))));
  const shown = scene.meshes.length, asked = new Map<string, Mesh>();
  const all = [...parts.values()].flat();
  for (const part of all) {
    const clone = part.clone.bind(part);
    part.clone = ((...a: Parameters<typeof clone>) => {
      const mesh = clone(...a) as Mesh, ready = mesh.isReady.bind(mesh);
      mesh.isReady = (...r) => { asked.set(mesh.material!.name, mesh); return ready(...r) || true; };
      return mesh;
    }) as typeof part.clone;
  }
  const warm = warmSmithy(scene, { parts });
  assert.equal(scene.meshes.length, shown, "its copies are left in the scene");
  for (let i = 0; i < 50 && !warm.step(0); i++) { /* one a step */ }
  assert.ok(warm.step(0), "never done");
  assert.deepEqual([...asked.keys()].sort(), [...new Set(all.map((p) => p.material!.name))].sort());
  for (const [name, mesh] of asked) assert.ok(mesh.hasThinInstances && mesh.receiveShadows, `${name}: another shader than a chunk's`);
  scene.dispose();
});

test("without the models there's nothing to wait for", () => {
  assert.ok(warmSmithy(new Scene(new NullEngine()), null).step(0));
});
