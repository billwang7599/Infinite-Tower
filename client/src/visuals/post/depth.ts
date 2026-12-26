/** The camera's depth for the atmosphere pass: the arena's geometry buffer when it has one, else a depth renderer of
 * its own, made only while a tier needs it (low makes none). View-space z in metres; 0 where nothing was drawn. */
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh.js";
import type { Camera } from "@babylonjs/core/Cameras/camera.js";
import { Constants } from "@babylonjs/core/Engines/constants.js";
import "@babylonjs/core/Rendering/depthRendererSceneComponent.js";
import { GeometryBufferRenderer } from "@babylonjs/core/Rendering/geometryBufferRenderer.js";
import type { Material } from "@babylonjs/core/Materials/material.js";
import type { RenderTargetTexture } from "@babylonjs/core/Materials/Textures/renderTargetTexture.js";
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
    // Full 32-bit floats: half floats step view z by centimetres at fighting range, and the shade's normals from those
    // terraces striped flat stone and ground in fine bands. Only high and ultra make this depth at all.
    const renderer = scene.enableDepthRenderer(camera, false, true, Constants.TEXTURE_NEAREST_SAMPLINGMODE, true);
    // The water's surface counts (the shade and the shafts lie on it, not on its bed), the grass doesn't (its blades
    // crowded round each other shaded the whole field), nor the
    // far trees and coarse rocks (models/coarse.ts: too far for either to show), flowers and other small pictures, nor
    // anything else see-through. The far land does: without it a low sun's haze stopped in a hard line where the near
    // land ended.
    renderer.forceDepthWriteTransparentMeshes = true;
    // Picked from what the camera draws each frame, not by a predicate: Babylon fills the list anew for one, and a
    // filled list marks every material's lights changed, so all their shaders were checked again every frame.
    const drawn: AbstractMesh[] = [], map = renderer.getDepthMap();
    map.getCustomRenderList = (_, list, length) => {
      drawn.length = 0;
      for (let i = 0; i < length; i++) {
        const mesh = list![i]!, own = ownDepth.get(mesh);
        if (!inDepth(mesh)) continue;
        if (own && own.on !== map) (own.on = map).setMaterialForRendering(mesh, own.material);
        drawn.push(mesh);
      }
      return drawn;
    };
    return () => renderer.getDepthMap();
  };
}

const ownDepth = new WeakMap<AbstractMesh, { material: Material; on: RenderTargetTexture | null }>();

/** Has a mesh drawn into the depth by a material of its own, which writes view-space z in red: what its look cuts away
 * or moves in its shader, Babylon's plain depth shader would draw whole and still. */
export function depthDrawnBy(mesh: AbstractMesh, material: Material): void {
  ownDepth.set(mesh, { material, on: null });
}

const isWater = (name: string) => name.startsWith("water-") || name.endsWith("-water");

const LEFT_OUT = ["grass-", "far-trees", "far-range", "props-"];

/** Whether the depth holds it. */
export function inDepth(mesh: AbstractMesh): boolean {
  if (LEFT_OUT.some((start) => mesh.name.startsWith(start)) || mesh.name.endsWith("-coarse")) return false;
  const material = mesh.material;
  if (material && isWater(material.name)) return true;
  return mesh.visibility >= 1 && !material?.needAlphaBlending();
}
