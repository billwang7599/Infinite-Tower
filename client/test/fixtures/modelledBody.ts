import { readFileSync } from "node:fs";
import { Mesh, Vector3, VertexData, type AbstractMesh } from "@babylonjs/core";
import { readPersonMesh, type PersonMesh } from "../../src/visuals/battle/person/mesh.js";
import type { PersonSkin } from "../../src/visuals/battle/person/skin.js";

/** The fighters' body as the game loads it. */
export const MODELLED: PersonMesh =
  readPersonMesh(new Uint8Array(readFileSync(new URL("../../public/models/person.glb", import.meta.url))));

/** A mesh's points as drawn now, in the world: bent by its skin as the shader does, or rigid. */
export function drawnPoints(mesh: AbstractMesh): Vector3[] {
  const at = mesh.getVerticesData("position")!, world = mesh.computeWorldMatrix(true), skin = mesh.skeleton as PersonSkin | null;
  const joints = skin && mesh.getVerticesData("matricesIndices")!, weights = skin && mesh.getVerticesData("matricesWeights")!;
  skin?.follow();
  return Array.from({ length: at.length / 3 }, (_, v) => {
    const p = Vector3.FromArray(at, v * 3);
    if (!skin) return Vector3.TransformCoordinates(p, world);
    const sum = Vector3.Zero();
    for (let i = v * 4; i < v * 4 + 4; i++) {
      if (weights![i]! > 0) sum.addInPlace(Vector3.TransformCoordinates(p, skin.move(joints![i]!)).scale(weights![i]!));
    }
    return Vector3.TransformCoordinates(sum, world);
  });
}

/** A rigid copy of a bent mesh as it's posed now, for picking rays, which don't see the bending. */
export function posedCopy(mesh: AbstractMesh): Mesh {
  const copy = new Mesh(mesh.name, mesh.getScene());
  Object.assign(new VertexData(), { positions: drawnPoints(mesh).flatMap((p) => p.asArray()), indices: mesh.getIndices()! }).applyToMesh(copy);
  return copy;
}
