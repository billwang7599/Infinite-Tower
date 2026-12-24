import type { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator.js";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh.js";

const sunk = new WeakSet<AbstractMesh>();

/** How far (metres) a sunk mesh's faces are drawn in along their normals in the shadow map, where the light grazes them. */
export const SUNK_BIAS = 0.09;

/**
 * A building casts with its faces sunk a few centimetres into it: its wide flat tops (a wall's walk, the castle's
 * roofs) lie almost along a low moon's light, and measured against their own depth would streak with fine lines
 * (shadow acne). Its outline barely shrinks, and its shadow still starts at its foot. Casting from the far side instead
 * (backFaceCasters.ts) lets a line of low sun in along the foot of a thin wall.
 */
export function castSunk(mesh: AbstractMesh): void {
  sunk.add(mesh);
}

export const castsSunk = (mesh: AbstractMesh): boolean => sunk.has(mesh);

/** Has `shadows` draw each such mesh with the deeper bias; the generator sets its own afresh for every mesh it draws. */
export function sunkCasting(shadows: ShadowGenerator): void {
  let deep = false;
  shadows.onBeforeShadowMapRenderMeshObservable.add((mesh) => { deep = sunk.has(mesh); });
  shadows.onBeforeShadowMapRenderObservable.add((effect) => {
    if (deep) effect.setFloat3("biasAndScaleSM", shadows.bias, SUNK_BIAS, shadows.depthScale);
  });
}
