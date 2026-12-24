import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture.js";
import { Texture } from "@babylonjs/core/Materials/Textures/texture.js";
import type { Color3 } from "@babylonjs/core/Maths/math.color.js";
import type { Scene } from "@babylonjs/core/scene.js";

/** A colour as 0–1 sRGB channels. */
export type Rgb = [number, number, number];

export const rgb = (c: Color3): Rgb => [c.r, c.g, c.b];
export const lerpRgb = (a: Rgb, b: Rgb, t: number): Rgb =>
  [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const scaleRgb = (a: Rgb, k: number): Rgb => [a[0] * k, a[1] * k, a[2] * k];

export function smoothstep(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** 0–1 from integer coordinates and a seed, the same every time. */
export function hash(x: number, y: number, seed = 0): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(seed | 0, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/**
 * Smooth value noise, 0–1, one lattice cell a unit. With `period` it wraps every that many cells, for a tiling picture.
 */
export function noise(x: number, y: number, seed = 0, period = 0): number {
  // Called tens of millions of times as an arena is painted: the plain sums, with nothing made on the way.
  let x0 = Math.floor(x), y0 = Math.floor(y), x1 = x0 + 1, y1 = y0 + 1;
  const fx = x - x0, fy = y - y0;
  if (period) {
    x0 = ((x0 % period) + period) % period;
    x1 = ((x1 % period) + period) % period;
    y0 = ((y0 % period) + period) % period;
    y1 = ((y1 % period) + period) % period;
  }
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = hash(x0, y0, seed), c = hash(x0, y1, seed);
  const top = a + (hash(x1, y0, seed) - a) * sx, bottom = c + (hash(x1, y1, seed) - c) * sx;
  return top + (bottom - top) * sy;
}

/** Two octaves: big soft shapes with a little detail on their edges. */
export const softNoise = (x: number, y: number, seed = 0, period = 0): number =>
  0.7 * noise(x, y, seed, period) + 0.3 * noise(x * 2.7, y * 2.7, seed + 7, period ? period * 2.7 : 0);

/**
 * A square picture whose every pixel is `color(x, z)`, in metres from its middle across `extentM`. Smooth (bilinear):
 * the post makes the game's pixels, and the floor's own would step twice.
 */
export function paintTexture(
  scene: Scene, name: string, sizePx: number, extentM: number, color: (x: number, z: number) => Rgb, tiles = 1,
): DynamicTexture {
  const tex = new DynamicTexture(name, { width: sizePx, height: sizePx }, scene, true);
  const g = tex.getContext() as CanvasRenderingContext2D;
  const image = g.createImageData(sizePx, sizePx), data = image.data;
  for (let py = 0; py < sizePx; py++) {
    // The picture's top row is the far side (+z): a disc's and a ground's UVs run v up with z.
    const z = ((sizePx - 1 - py) / (sizePx - 1) - 0.5) * extentM;
    for (let px = 0; px < sizePx; px++) {
      const x = (px / (sizePx - 1) - 0.5) * extentM, c = color(x, z), i = (py * sizePx + px) * 4;
      data[i] = Math.round(Math.min(1, Math.max(0, c[0])) * 255);
      data[i + 1] = Math.round(Math.min(1, Math.max(0, c[1])) * 255);
      data[i + 2] = Math.round(Math.min(1, Math.max(0, c[2])) * 255);
      data[i + 3] = 255;
    }
  }
  g.putImageData(image, 0, 0);
  tex.update();
  tex.wrapU = tex.wrapV = tiles > 1 ? Texture.WRAP_ADDRESSMODE : Texture.CLAMP_ADDRESSMODE;
  tex.uScale = tex.vScale = tiles;
  tex.anisotropicFilteringLevel = 8;
  return tex;
}
