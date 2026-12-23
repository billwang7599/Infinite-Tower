/** The camera's depth for the atmosphere pass: the arena's geometry buffer when it has one, else a depth renderer of
 * its own, made only while a tier needs it (low makes none). View-space z in metres; 0 where nothing was drawn. */
import type { Camera } from "@babylonjs/core/Cameras/camera.js";
import { Constants } from "@babylonjs/core/Engines/constants.js";
import "@babylonjs/core/Rendering/depthRendererSceneComponent.js";
import { GeometryBufferRenderer } from "@babylonjs/core/Rendering/geometryBufferRenderer.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { DepthSource } from "./atmosphere.js";

export function sceneDepth(scene: Scene, camera: Camera): (on: boolean) => DepthSource {
  let own = false;
  return (on) => {
    const gbuffer = scene.geometryBufferRenderer;
    if (gbuffer) {
      const textures = gbuffer.getGBuffer().textures;
      return () => textures[gbuffer.getTextureIndex(GeometryBufferRenderer.DEPTH_TEXTURE_TYPE)] ?? null;
    }
    if (!on) {
      if (own) scene.disableDepthRenderer(camera);
      own = false;
      return () => null;
    }
    own = true;
    const renderer = scene.enableDepthRenderer(camera, false, false, Constants.TEXTURE_NEAREST_SAMPLINGMODE, true);
    return () => renderer.getDepthMap();
  };
}
