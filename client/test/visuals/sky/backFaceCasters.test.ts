import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, test } from "node:test";
import { fileURLToPath } from "node:url";
import {
  Color3, FreeCamera, MeshBuilder, NullEngine, Scene, StandardMaterial, TransformNode, Vector3, type AbstractMesh,
  type Mesh, type ShadowGenerator,
} from "@babylonjs/core";
import { instanceModel, modelFrom } from "../../../src/visuals/models/load.js";
import type { ModelName } from "../../../src/visuals/models/catalog.js";
import { createSky, type MapLight } from "../../../src/visuals/sky/sky.js";
import { makeToon } from "../../../src/visuals/toon/fighters.js";
import { arenaSky } from "../../../src/visuals/arenas/index.js";

const PUBLIC = fileURLToPath(new URL("../../../public/models/", import.meta.url));
const bytes = (name: ModelName) => new Uint8Array(readFileSync(`${PUBLIC}${name}.glb`));

/**
 * Renders each shadow map once and notes, for every mesh drawn into it, whether the faces the engine culled while it
 * was drawn were its back faces (the NullEngine draws nothing, so the culling asked of it is what's read).
 */
function culledBackWhileCast(scene: Scene, generators: ShadowGenerator[]): Map<AbstractMesh, boolean>[] {
  const engine = scene.getEngine();
  let cullBack = true;
  const setState = engine.setState.bind(engine), setCull = engine.setStateCullFaceType.bind(engine);
  engine.setState = (culling, zOffset, force, reverse, cullBackFaces, ...rest) => {
    cullBack = cullBackFaces ?? true;
    setState(culling, zOffset, force, reverse, cullBackFaces, ...rest);
  };
  engine.setStateCullFaceType = (cullBackFaces, force) => {
    cullBack = cullBackFaces ?? true;
    setCull(cullBackFaces, force);
  };
  return generators.map((g) => {
    const drawn = new Map<AbstractMesh, boolean>();
    const o = g.onAfterShadowMapRenderMeshObservable.add((mesh) => drawn.set(mesh, cullBack));
    // A draw waits for its shaders, which the NullEngine has ready by the next render.
    for (let i = 0; i < 3; i++) scene.render();
    g.onAfterShadowMapRenderMeshObservable.remove(o);
    return drawn;
  });
}

describe("solid models cast from their far side", () => {
  test("a placed model's lit parts are drawn into the sun's and a lamp's shadow maps with their front faces culled, a built box with its back faces", async () => {
    const scene = new Scene(new NullEngine());
    const sky = createSky(scene);
    const lamp: MapLight = { at: { x: 0, y: 3, z: 0 }, color: new Color3(1, 0.8, 0.6), intensity: 1, rangeM: 30, flicker: 0 };
    sky.look(arenaSky("forest-clearing", "grass-field"), [lamp]);
    scene.activeCamera = new FreeCamera("cam", new Vector3(0, 2, -8), scene);
    const root = new TransformNode("root", scene);
    const lit = instanceModel(await modelFrom(scene, bytes("rock-c")), root, "rock-c", [{ x: 2, z: 1, scale: 1, yaw: 0 }],
      makeToon(scene, () => 1));
    for (const m of lit) sky.castShadows(m);
    const box = MeshBuilder.CreateBox("box", {}, scene);
    box.material = new StandardMaterial("box", scene);
    box.position.set(-2, 0.5, 0);
    sky.castShadows(box);
    // The lamp near the camera gets its shadows on.
    sky.frame(0, { x: 0, y: 2, z: -8 });
    const generators = scene.lights.map((l) => l.getShadowGenerator() as ShadowGenerator | null)
      .filter((g): g is ShadowGenerator => !!g && g.getLight().isEnabled() && g.getLight().shadowEnabled && g.getShadowMap()!.renderList!.length > 0);
    assert.equal(generators.length, 2, "the sun and the lamp");
    for (const drawn of culledBackWhileCast(scene, generators)) {
      assert.equal(drawn.get(box), true, "a built box casts from its faces turned to the light, Babylon's own way");
      for (const part of lit as Mesh[]) {
        assert.ok(drawn.has(part), `${part.name} was drawn into the shadow map`);
        assert.equal(drawn.get(part), false, `${part.name} casts from its far side`);
      }
    }
  });
});
