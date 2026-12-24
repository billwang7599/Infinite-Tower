import { Constants } from "@babylonjs/core/Engines/constants.js";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { BLENDED } from "../toon/dither.js";
import { ON_TOP_GROUP, SHARP_GROUP } from "./pixel.js";

/**
 * Parts blended over what's behind them as one surface: drawn by hand once everything solid is (a foe's blade too, so
 * it shows through), first their depth alone, then their colour where it's the nearest. So nothing inside shows, and
 * there's no dot pattern. Their shadow and the outline's depth take them as see-through, as any faded part's
 * (toon/ditherPass.ts). They draw with the shaders they have, so nothing compiles as they fade.
 */
export interface SeeThrough {
  /** Every part and how whole it is (under 1); null: all drawn as usual again. */
  show(parts: readonly { mesh: AbstractMesh; seen: number }[] | null): void;
  dispose(): void;
}

/** No camera draws this layer: a part on it is left to `draw`, but still casts its shadow (shadow maps take all). */
const BY_HAND_LAYER = 0x10000000;

export function seeThrough(scene: Scene): SeeThrough {
  const layers = new Map<AbstractMesh, number>();
  let parts: readonly { mesh: AbstractMesh; seen: number }[] = [], pending = false;

  const draw = () => {
    if (!pending) return;
    pending = false;
    const engine = scene.getEngine(), drawn = parts.filter(({ mesh }) => !mesh.isDisposed() && mesh.isEnabled() && mesh.isVisible);
    if (drawn.length === 0) return;
    // The depth first, by blending in none of the colour. Turning colour writes off instead makes Babylon swap in a
    // depth-only shader, which the second pass in the same frame would then draw with: a black head.
    engine.setAlphaMode(Constants.ALPHA_COMBINE);
    engine.setDepthWrite(true);
    for (const { mesh } of drawn) {
      mesh.visibility = BLENDED;
      for (const sub of mesh.subMeshes) sub.render(false);
    }
    for (const { mesh, seen } of drawn) {
      mesh.visibility = BLENDED + seen;
      for (const sub of mesh.subMeshes) sub.render(true);
    }
    engine.setAlphaMode(Constants.ALPHA_DISABLE);
    for (const { mesh, seen } of drawn) mesh.visibility = seen;
  };

  // After the solid blades and before what's see-through among them; with none of either, before what's drawn over all.
  const start = scene.onBeforeDrawPhaseObservable.add(() => { pending = parts.length > 0; });
  const sharp = scene.renderingManager.getRenderingGroup(SHARP_GROUP);
  sharp.onBeforeTransparentRendering = draw;
  const top = scene.onBeforeRenderingGroupObservable.add(({ renderingGroupId, renderingManager }) => {
    if (renderingGroupId === ON_TOP_GROUP && renderingManager === scene.renderingManager) draw();
  });
  const end = scene.onAfterDrawPhaseObservable.add(draw);

  const show: SeeThrough["show"] = (next) => {
    parts = next ?? [];
    if (!next) {
      for (const [mesh, layer] of layers) {
        mesh.layerMask = layer;
        mesh.visibility = 1;
      }
      layers.clear();
      return;
    }
    for (const { mesh, seen } of next) {
      if (!layers.has(mesh)) layers.set(mesh, mesh.layerMask);
      mesh.layerMask = BY_HAND_LAYER;
      mesh.visibility = seen;
    }
  };

  return {
    show,
    dispose() {
      show(null);
      scene.onBeforeDrawPhaseObservable.remove(start);
      scene.onBeforeRenderingGroupObservable.remove(top);
      scene.onAfterDrawPhaseObservable.remove(end);
      if (sharp.onBeforeTransparentRendering === draw) sharp.onBeforeTransparentRendering = () => {};
    },
  };
}
