import type { Material } from "@babylonjs/core/Materials/material.js";
import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import type { Standing } from "./standing.js";

/** One shape drawn at however many places this frame asks for, in one draw. */
export interface Crowd { readonly mesh: Mesh; show(trees: readonly Standing[]): void }

export function crowd(part: Mesh, name: string, material: Material, root: TransformNode): Crowd {
  const mesh = part.clone(name, root);
  // Thin instances live on the geometry, which a clone shares with the kept model.
  mesh.makeGeometryUnique();
  mesh.material = material;
  mesh.isPickable = false;
  // Its colours' alpha says how loose it hangs in the wind (treeShader.ts), not how see-through it is.
  mesh.hasVertexAlpha = false;
  mesh.receiveShadows = true;
  mesh.freezeWorldMatrix();
  let room = 8, data = new Float32Array(16 * room), shown: readonly Standing[] = [];
  mesh.thinInstanceSetBuffer("matrix", data, 16, false);
  mesh.setEnabled(false);
  return {
    mesh,
    show(trees) {
      if (trees.length === shown.length && trees.every((t, i) => t === shown[i])) return;
      shown = trees;
      // None placed would draw the shape itself, at the world's middle.
      mesh.setEnabled(trees.length > 0);
      if (trees.length === 0) return;
      if (trees.length > room) {
        while (room < trees.length) room *= 2;
        data = new Float32Array(16 * room);
        mesh.thinInstanceSetBuffer("matrix", data, 16, false);
      }
      trees.forEach((t, i) => data.set(t.matrix, 16 * i));
      mesh.thinInstanceCount = trees.length;
      mesh.thinInstanceBufferUpdated("matrix");
      mesh.thinInstanceRefreshBoundingInfo(true);
    },
  };
}
