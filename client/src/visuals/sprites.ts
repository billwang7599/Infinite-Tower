/** Pixel-art materials. Sprite frames are drawn in code on a 24x24 "pixel" grid, side views facing right. */
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture.js";
import { Texture } from "@babylonjs/core/Materials/Textures/texture.js";
import { Material } from "@babylonjs/core/Materials/material.js";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { SPRITE_PX } from "../gfx/grid.js";
import { Pen } from "./overworld/props.js";

export type Px = (x: number, y: number, w: number, h: number, color: string) => void;
export type SpriteDraw = (px: Px) => void;

/** One sprite frame, ready for a quad: transparent pixels cut out (alpha test), unlit: its colours × emissiveColor. */
export function spriteMaterial(scene: Scene, name: string, draw: SpriteDraw): StandardMaterial {
  const tex = spriteTexture(scene, name, draw);
  const m = new StandardMaterial(name, scene);
  m.diffuseTexture = tex;
  m.disableLighting = true;
  m.emissiveColor = Color3.White();
  m.specularColor = Color3.Black();
  m.backFaceCulling = false;
  // Babylon 9 tests the final alpha, so the texture's alpha must be wired in too.
  m.useAlphaFromDiffuseTexture = true;
  m.transparencyMode = Material.MATERIAL_ALPHATEST;
  return m;
}

/** Draw a sprite material's frame again, in place (a new look for the player, say). */
export function redrawSprite(material: StandardMaterial, draw: SpriteDraw): void {
  paint(material.diffuseTexture as DynamicTexture, draw);
}

const TEXELS_PER_PX = 8;
const TEXTURE_SIZE = SPRITE_PX * TEXELS_PER_PX;

function spriteTexture(scene: Scene, name: string, draw: SpriteDraw): DynamicTexture {
  const size = { width: TEXTURE_SIZE, height: TEXTURE_SIZE };
  const tex = new DynamicTexture(name, size, scene, false, Texture.NEAREST_SAMPLINGMODE);
  paint(tex, draw);
  tex.hasAlpha = true;
  return tex;
}

function paint(tex: DynamicTexture, draw: SpriteDraw): void {
  const ctx = tex.getContext() as CanvasRenderingContext2D;
  ctx.clearRect(0, 0, TEXTURE_SIZE, TEXTURE_SIZE);
  draw((x, y, w, h, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(x * TEXELS_PER_PX, y * TEXELS_PER_PX, w * TEXELS_PER_PX, h * TEXELS_PER_PX);
  });
  tex.update();
}

export function pixelCanvas(
  scene: Scene, name: string, widthPx: number, heightPx: number, draw: (pen: Pen) => void, alpha = true,
): DynamicTexture {
  const tex = new DynamicTexture(name, { width: widthPx, height: heightPx }, scene, false, Texture.NEAREST_SAMPLINGMODE);
  const ctx = tex.getContext() as CanvasRenderingContext2D;
  ctx.clearRect(0, 0, widthPx, heightPx);
  draw(new Pen(ctx));
  tex.update();
  tex.hasAlpha = alpha;
  return tex;
}
