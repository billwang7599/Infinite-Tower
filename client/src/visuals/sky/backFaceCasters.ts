import type { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator.js";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh.js";

const solids = new WeakSet<AbstractMesh>();

/**
 * A faceted solid (a loaded model's lit part) casts from its far side: its shadow map holds the faces turned away
 * from the light, so a face turned to it is never measured against its own depth. Cast from its near side, a face
 * the light grazes shades itself in dark streaks (shadow acne), which no bias small enough to keep shadows at a foot
 * takes away. Only culled meshes: closed solids, or the ground, whose far side is its banks and steps; a card's both
 * sides cast either way.
 */
export function castFromFarSide(mesh: AbstractMesh): void {
  solids.add(mesh);
}

/** Whether `mesh` casts from its far side. */
export const castsFromFarSide = (mesh: AbstractMesh): boolean => solids.has(mesh);

/**
 * Has `shadows` draw each such solid with its other side culled. The generator has just set the cull state from the
 * mesh's material; the next mesh's sets it afresh.
 */
export function farSideCasting(shadows: ShadowGenerator): void {
  const engine = shadows.getShadowMap()!.getScene()!.getEngine();
  shadows.onBeforeShadowMapRenderMeshObservable.add((mesh) => {
    const material = mesh.material;
    if (!material?.backFaceCulling || !solids.has(mesh)) return;
    engine.setStateCullFaceType(!(material.cullBackFaces ?? true));
  });
}
