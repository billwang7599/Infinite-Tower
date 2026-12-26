import assert from "node:assert/strict";
import { test } from "node:test";
import { NullEngine } from "@babylonjs/core/Engines/nullEngine.js";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import type { UniformBuffer } from "@babylonjs/core/Materials/uniformBuffer.js";
import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import type { SubMesh } from "@babylonjs/core/Meshes/subMesh.js";
import { Scene } from "@babylonjs/core/scene.js";
import { aimHole, holeIn, setHoleOpen } from "../../../src/visuals/overworld/holePlugin.js";

// Babylon hands a plugin each mesh it draws (hardBindForSubMesh) only when the plugin asked for its extra events before
// it was turned on; without that every mesh drew with the hole shut, however open it was set.
test("each mesh's opening reaches the shader when the material binds that mesh", () => {
  const scene = new Scene(new NullEngine());
  const material = new StandardMaterial("town", scene);
  holeIn(material);
  const house = new Mesh("house", scene), shed = new Mesh("shed", scene);
  setHoleOpen(house, 0.6);
  aimHole({ x: 0, y: 9, z: 12 }, { x: 1, y: 0, z: 2 });
  const bound = (mesh: Mesh) => {
    const set: Record<string, number[]> = {};
    const ubo = {
      updateFloat: (name: string, v: number) => { set[name] = [v]; },
      updateFloat3: (name: string, a: number, b: number, c: number) => { set[name] = [a, b, c]; },
    } as unknown as UniformBuffer;
    const inside = material as unknown as {
      _uniformBuffer: UniformBuffer; _callbackPluginEventHardBindForSubMesh: (e: object) => void;
    };
    inside._uniformBuffer = ubo;
    inside._callbackPluginEventHardBindForSubMesh({ subMesh: { getMesh: () => mesh } as unknown as SubMesh });
    return set;
  };
  const opened = bound(house);
  assert.deepEqual(opened["holeOpen"], [0.6]);
  assert.deepEqual(opened["holeEye"], [0, 9, 12]);
  assert.deepEqual(opened["holeAt"]?.map((v) => Math.round(v * 100) / 100), [1, 0.65, 2]);
  assert.deepEqual(bound(shed)["holeOpen"], [0], "a mesh not set open draws shut");
  setHoleOpen(house, 0);
  assert.deepEqual(bound(house)["holeOpen"], [0], "and shut again once set shut");
});
