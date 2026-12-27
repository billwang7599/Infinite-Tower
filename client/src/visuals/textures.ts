import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture.js";
import { Texture } from "@babylonjs/core/Materials/Textures/texture.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { seededRandom } from "@infinite-tower/shared";

interface DrawnTextureOptions {
  /** Pixels; height defaults to width. */
  width: number;
  height?: number;
  mipmaps?: boolean;
  /** Repeat across the surface (tiling). */
  wrap?: boolean;
  /** Use the canvas's alpha (transparent parts). */
  alpha?: boolean;
}

/** A texture drawn once with the 2D canvas API. */
function drawnTexture(
  scene: Scene, name: string, opts: DrawnTextureOptions, draw: (ctx: CanvasRenderingContext2D) => void,
): DynamicTexture {
  const { width, height = width, mipmaps = false } = opts;
  const tex = new DynamicTexture(name, { width, height }, scene, mipmaps);
  draw(tex.getContext() as CanvasRenderingContext2D);
  tex.update();
  if (opts.wrap) tex.wrapU = tex.wrapV = Texture.WRAP_ADDRESSMODE;
  if (opts.alpha) tex.hasAlpha = true;
  return tex;
}

/** Soft round shadow. */
export function blobTexture(scene: Scene): DynamicTexture {
  const size = 64;
  return drawnTexture(scene, "blob", { width: size, alpha: true }, (ctx) => {
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0, "rgba(0,0,0,0.55)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  });
}

export function glowTexture(scene: Scene): DynamicTexture {
  const size = 64;
  return drawnTexture(scene, "glow", { width: size, alpha: true }, (ctx) => {
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.25, "rgba(255,255,255,0.7)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  });
}

export function puffTexture(scene: Scene): DynamicTexture {
  const size = 64;
  return drawnTexture(scene, "puff", { width: size, alpha: true }, (ctx) => {
    const rand = seededRandom(7);
    for (let i = 0; i < 9; i++) {
      const x = size / 2 + (rand() - 0.5) * 24, y = size / 2 + (rand() - 0.5) * 24, r = 10 + rand() * 12;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, "rgba(255,255,255,0.45)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, size, size);
    }
  });
}
