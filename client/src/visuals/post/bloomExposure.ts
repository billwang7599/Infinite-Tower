/**
 * Bloom's threshold is judged on the exposed picture, but Babylon copies the scene's exposure into the bloom only once,
 * when the pipeline is built. Our exposure moves with the sun (mood/noon.ts): a scene entered at noon kept noon's all
 * night, and pale faces glowed; one entered at night bloomed too little by day. This keeps the two the same.
 */
import type { Scene } from "@babylonjs/core/scene.js";

/** An arena's bloom starts here: only what's brighter than lit white. */
export const BLOOM_THRESHOLD = 0.95;

/** What Babylon's bloom keeps to itself (bloomEffect.d.ts); read every frame, as changing its scale makes a new one. */
type WithBloom = { bloom: { _downscale: { _exposure: number } } };

export function bloomFollowsExposure(scene: Scene, pipeline: object): void {
  scene.onBeforeCameraRenderObservable.add(() => {
    (pipeline as WithBloom).bloom._downscale._exposure = scene.imageProcessingConfiguration.exposure;
  });
}
