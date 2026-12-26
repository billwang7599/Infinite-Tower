/**
 * A cut-out picture seen through evenly, at its mesh's `visibility`. Its material is shared by everyone who looks alike,
 * and a cut-out one draws every mesh whole; a mesh made glass is blended instead, with the shader it already has, so
 * nothing compiles as it fades.
 */
import type { Material } from "@babylonjs/core/Materials/material.js";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh.js";

const glass = new WeakSet<AbstractMesh>(), known = new WeakSet<Material>();

/** Drawn after all else see-through (water, the ground's small shadows, names): laid over whatever it stands before. */
const LAST = Infinity;

export function setGlass(mesh: AbstractMesh, on: boolean): void {
  if (on && mesh.material) blendsGlass(mesh.material);
  if (on === glass.has(mesh)) return;
  if (on) glass.add(mesh);
  else glass.delete(mesh);
  mesh.alphaIndex = on ? LAST : Number.MAX_VALUE;
}

function blendsGlass(material: Material): void {
  if (known.has(material)) return;
  known.add(material);
  const blends = material.needAlphaBlendingForMesh.bind(material), ready = material.isReadyForSubMesh.bind(material);
  // Asked while it picks its shader, it answers as ever: "blended" would be another shader, drawing the very same.
  let picking = false;
  material.needAlphaBlendingForMesh = (mesh) => (!picking && glass.has(mesh)) || blends(mesh);
  material.isReadyForSubMesh = (...asked) => {
    picking = true;
    try {
      return ready(...asked);
    } finally {
      picking = false;
    }
  };
}
