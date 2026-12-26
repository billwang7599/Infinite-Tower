/** A picture drawn by both scenes: the engine keeps it once, until neither uses it. */
import type { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture.js";
import { Texture } from "@babylonjs/core/Materials/Textures/texture.js";
import type { Scene } from "@babylonjs/core/scene.js";

export function sharedIn(scene: Scene, picture: DynamicTexture): Texture | null {
  const held = picture.getInternalTexture();
  if (!held) return null;
  const t = new Texture(null, scene);
  held.incrementReferences();
  t._texture = held;
  t.name = picture.name;
  t.wrapU = picture.wrapU;
  t.wrapV = picture.wrapV;
  t.anisotropicFilteringLevel = picture.anisotropicFilteringLevel;
  t.hasAlpha = false;
  return t;
}
