/**
 * What a scene's first frame would compile, as parts to ready one by one (warm.ts): each mesh's material and its
 * extra passes (depth, glow), each shadow map's depth shader per caster, and the camera's post-processes.
 */
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh.js";
import type { RenderTargetTexture } from "@babylonjs/core/Materials/Textures/renderTargetTexture.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { Warmable } from "./warm.js";

const drawn = (m: AbstractMesh) => m.isEnabled() && m.isVisible && (m.subMeshes?.length ?? 0) > 0;

const instanced = (scene: Scene, m: AbstractMesh) =>
  m.hasThinInstances || m.getClassName() === "InstancedMesh" ||
  (scene.getEngine().getCaps().instancedArrays && "instances" in m && (m.instances as unknown[]).length > 0);

export function warmParts(scene: Scene): Warmable[] {
  const meshes = scene.meshes.filter(drawn);
  const own: Warmable[] = meshes.map((mesh) => ({
    isReady: () => {
      if (!mesh.isReady(true)) return false;
      const many = instanced(scene, mesh);
      return scene._isReadyForMeshStage.reduce((ready, step) => step.action(mesh, many) && ready, true);
    },
  }));
  const maps = scene.lights.flatMap((l) => (l.isEnabled() && l.shadowEnabled ? [l.getShadowGenerator()?.getShadowMap()] : []))
    .filter((map): map is RenderTargetTexture => !!map?.customIsReadyFunction);
  const shadows: Warmable[] = maps.flatMap((map) =>
    (map.renderList ?? []).filter(drawn).map((mesh) => ({ isReady: () => map.customIsReadyFunction(mesh, 1, true) })));
  const camera = scene.activeCamera;
  return [...own, ...shadows, ...(camera ? [{ isReady: () => camera.isReady(true) }] : [])];
}
