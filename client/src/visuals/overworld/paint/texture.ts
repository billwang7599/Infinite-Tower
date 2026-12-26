import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture.js";
import { Texture } from "@babylonjs/core/Materials/Textures/texture.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { Rgb } from "../../regions/palette.js";

/**
 * A painted texture for the smooth look: mipmapped and filtered (trilinear, a little anisotropic), so nothing shows
 * blocks close up or shimmers far off. Painted pixel by pixel, row 0 at the top.
 */
export const SMOOTH_ANISOTROPY = 4;

export type PixelPaint = (x: number, y: number) => Rgb;

export function smoothTexture(
  scene: Scene, name: string, width: number, height: number, paint: (pixels: Uint8ClampedArray) => void,
  wrap = false,
): DynamicTexture {
  return smoothCanvas(scene, name, width, height, (ctx) => {
    const image = ctx.createImageData(width, height);
    paint(image.data);
    ctx.putImageData(image, 0, 0);
  }, wrap);
}

/** The same, drawn on its canvas. */
export function smoothCanvas(
  scene: Scene, name: string, width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void, wrap = false,
): DynamicTexture {
  const tex = new DynamicTexture(name, { width, height }, scene, true, Texture.TRILINEAR_SAMPLINGMODE);
  draw(tex.getContext() as CanvasRenderingContext2D);
  tex.anisotropicFilteringLevel = SMOOTH_ANISOTROPY;
  tex.wrapU = tex.wrapV = wrap ? Texture.WRAP_ADDRESSMODE : Texture.CLAMP_ADDRESSMODE;
  tex.hasAlpha = false;
  tex.update();
  return tex;
}

/** Fills an RGBA buffer `width` wide from a colour a pixel (opaque). */
export function fillPixels(px: Uint8ClampedArray, width: number, height: number, paint: PixelPaint): void {
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const c = paint(x, y), o = (y * width + x) * 4;
      px[o] = c[0] * 255; px[o + 1] = c[1] * 255; px[o + 2] = c[2] * 255; px[o + 3] = 255;
    }
  }
}
