import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, test } from "node:test";
import { fileURLToPath } from "node:url";
import { MeshBuilder, NullEngine, Scene, StandardMaterial, TransformNode, Vector3, type Mesh } from "@babylonjs/core";
import type { ArenaScene } from "../../../src/visuals/battle/scene.js";
import { MODELS, type ModelName } from "../../../src/visuals/models/catalog.js";
import { instanceModel, MODEL_TONE, modelFrom, placeModel } from "../../../src/visuals/models/load.js";
import { makeToon } from "../../../src/visuals/toon/fighters.js";
import { ToonPlugin } from "../../../src/visuals/toon/plugin.js";

const PUBLIC = fileURLToPath(new URL("../../../public/models/", import.meta.url));
const bytes = (name: ModelName) => new Uint8Array(readFileSync(`${PUBLIC}${name}.glb`));

function arena() {
  const scene = new Scene(new NullEngine());
  const shadows: Mesh[] = [];
  const ctx = {
    scene, toon: makeToon(scene, () => 1), sky: { castShadows: (m: Mesh) => shadows.push(m) },
  } as unknown as ArenaScene;
  const load = (s: Scene, name: ModelName) => modelFrom(s, bytes(name));
  return { scene, ctx, shadows, load, root: new TransformNode("root", scene) };
}

describe("loaded models", () => {
  test("a GLB's parts come in as the game's plain materials, named by part, in sRGB", async () => {
    const { scene } = arena();
    const parts = await modelFrom(scene, bytes("anvil"));
    const names = parts.map((p) => p.material!.name).sort();
    assert.ok(names.includes("anvil-iron") && names.includes("stump-wood"), names.join());
    for (const p of parts) assert.ok(p.material instanceof StandardMaterial);
    const wood = parts.find((p) => p.material!.name === "stump-wood")!.material as StandardMaterial;
    // Toned down by one share, so the cel look's lit side sits with the ground it stands on.
    assert.ok(Math.abs(wood.diffuseColor.r - (0xb4 / 255) * MODEL_TONE) < 0.01, `${wood.diffuseColor}`);
    assert.ok(MODEL_TONE > 0.4 && MODEL_TONE < 1);
    // Kept out of the scene: only placing a model draws it.
    for (const p of parts) assert.equal(scene.meshes.includes(p), false);
  });

  test("every model, placed, draws its outside: its faces turn out as Babylon draws them, as a built box's do", async () => {
    const { scene, ctx, root } = arena();
    // A face's front as Babylon draws it comes from its winding and the side orientation the mesh is drawn with
    // (the material's, or the mesh's when the material leaves it unset); a part is outward when its fronts' windings
    // turn the way its normals point, as a box Babylon builds itself does.
    const outward = (mesh: Mesh) => {
      const pos = mesh.getVerticesData("position")!, nor = mesh.getVerticesData("normal")!, idx = mesh.getIndices()!;
      const at = (i: number) => Vector3.FromArray(pos, i * 3);
      let along = 0;
      for (let t = 0; t < idx.length; t += 3) {
        const a = at(idx[t]!), face = Vector3.Cross(at(idx[t + 1]!).subtract(a), at(idx[t + 2]!).subtract(a));
        if (Vector3.Dot(face, Vector3.FromArray(nor, idx[t]! * 3)) > 0) along++;
      }
      const share = along / (idx.length / 3);
      const side = mesh.material?.sideOrientation ?? mesh.sideOrientation;
      return { share, side };
    };
    const box = MeshBuilder.CreateBox("box", {}, scene);
    box.material = new StandardMaterial("box", scene);
    const babylons = outward(box);
    for (const name of MODELS) {
      instanceModel(await modelFrom(scene, bytes(name)), root, name, [{ x: 0, z: 0, scale: 1, yaw: 0 }], ctx.toon);
    }
    // Every part, glows and outline hulls too: a hull's fronts turn out like its part's, so culling them shows its inside.
    const parts = root.getChildMeshes() as Mesh[];
    assert.ok(parts.length > 2 * MODELS.length && parts.some((p) => p.name.endsWith("-outline")));
    for (const part of parts) {
      const { share, side } = outward(part);
      const drawn = side === babylons.side ? share : 1 - share;
      assert.ok(Math.abs(drawn - babylons.share) < 0.25, `${part.name}: ${drawn} of its faces turn out, a box ${babylons.share}`);
    }
  });

  test("the model stands upright on the ground, its feet at zero", async () => {
    const { scene } = arena();
    const parts = await modelFrom(scene, bytes("arena-ruin-column"));
    let lo = Infinity, hi = -Infinity;
    for (const p of parts) {
      const { minimum, maximum } = p.getBoundingInfo().boundingBox;
      lo = Math.min(lo, minimum.y);
      hi = Math.max(hi, maximum.y);
    }
    assert.ok(Math.abs(lo) < 0.1 && hi > 4, `${lo}..${hi}`);
  });

  test("placed, each part is one thin-instanced mesh, cel shaded, outlined at every spot, casting shadow", async () => {
    const { ctx, root, shadows, load } = arena();
    const spots = [{ x: 30, z: 0, scale: 1, yaw: 0 }, { x: -30, z: 4, scale: 1.2, yaw: 1 }];
    await placeModel(ctx, root, "anvil", spots, true, load);
    const meshes = root.getChildMeshes(true) as Mesh[];
    assert.ok(meshes.length >= 3);
    for (const mesh of meshes) {
      assert.equal(mesh.thinInstanceCount, 2, mesh.name);
      assert.equal(mesh.isPickable, false, "decoration only");
      assert.ok((mesh.material as StandardMaterial).pluginManager?.getPlugin(ToonPlugin.NAME), mesh.name);
      const hull = mesh.getChildMeshes(true)[0] as Mesh;
      assert.equal(hull.thinInstanceCount, 2, `${mesh.name}'s outline`);
    }
    assert.equal(shadows.length, meshes.length);
  });

  test("the forge's embers glow as drawn: unlit, no toon light, no outline, no shadow", async () => {
    const { ctx, root, shadows, load } = arena();
    await placeModel(ctx, root, "forge", [{ x: 0, z: 30, scale: 1, yaw: 0 }], true, load);
    const ember = (root.getChildMeshes(true) as Mesh[]).find((m) => m.material!.name === "forge-glow")!;
    const m = ember.material as StandardMaterial;
    assert.equal(m.disableLighting, true);
    assert.ok(m.emissiveColor.r > 0.9);
    assert.equal(m.pluginManager?.getPlugin(ToonPlugin.NAME) ?? null, null);
    assert.equal(ember.getChildMeshes(true).length, 0);
    assert.equal(shadows.includes(ember), false);
  });

  test("nothing is drawn when the arena has gone before the model arrives", async () => {
    const { ctx, root, load } = arena();
    root.dispose();
    await placeModel(ctx, root, "rock-a", [{ x: 30, z: 0, scale: 1, yaw: 0 }], true, load);
    assert.equal(ctx.scene.meshes.length, 0);
  });
});
