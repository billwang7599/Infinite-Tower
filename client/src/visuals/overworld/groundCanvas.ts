import type { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { Rect, Theme, WorldMap } from "@infinite-tower/shared";
import { PX_PER_TILE } from "../../gfx/grid.js";
import { paintSmoothChunk } from "../regions/smooth/paintChunk.js";
import { finishChunkGround, paintGround, type LooksAt } from "../regions/tiles.js";
import { pixelCanvas } from "../sprites.js";
import { landCost } from "./landTier.js";
import { smoothCanvas, smoothTexture } from "./paint/texture.js";
import { Pen } from "./props.js";
import { shadeTufts, type GrownFoot } from "./tuftShade.js";

/** A chunk's ground picture in the old pixel look: painted tile by tile at the ground's 16 pixels a tile. */
export function* pixelChunkCanvas(
  scene: Scene, name: string, map: WorldMap, chunk: Rect, looksAt: LooksAt,
): Generator<void, DynamicTexture> {
  const canvas = pixelCanvas(scene, name, chunk.w * PX_PER_TILE, chunk.h * PX_PER_TILE, () => {}, false);
  const ctx = canvas.getContext() as CanvasRenderingContext2D;
  yield* paintGround(new Pen(ctx), map, chunk, looksAt);
  if (landCost().groundBake) yield* finishChunkGround(ctx, map, chunk, looksAt);
  canvas.update();
  return canvas;
}

/** The smooth look's ground, shaded under the `feet` of what grows on it: painted point by point, then mipmapped and filtered (paint/texture.ts). */
export function* smoothChunkCanvas(
  scene: Scene, name: string, map: WorldMap, chunk: Rect, theme: Theme, ground: { pxPerTile: number; contact: boolean },
  feet: Iterable<GrownFoot>,
): Generator<void, DynamicTexture> {
  const w = chunk.w * ground.pxPerTile, h = chunk.h * ground.pxPerTile, pixels = new Uint8ClampedArray(w * h * 4);
  yield* paintSmoothChunk(pixels, ground.pxPerTile, map, chunk, theme, ground.contact);
  // Not on Medium, whose ground has no shader to lay their shadows with.
  if (ground.contact && landCost().groundShader) yield* shadeTufts(pixels, ground.pxPerTile, chunk, feet);
  return smoothTexture(scene, name, w, h, (px) => px.set(pixels));
}

/** Copies a ground's `picture` and paints only `parts` of its chunk again, where the map given has other things on it. */
export function* repaintedCanvas(
  scene: Scene, name: string, picture: DynamicTexture, map: WorldMap, chunk: Rect, theme: Theme,
  ground: { pxPerTile: number; contact: boolean }, feet: Iterable<GrownFoot>, parts: readonly Rect[],
): Generator<void, DynamicTexture> {
  const { width, height } = picture.getSize(), { pxPerTile, contact } = ground, all = [...feet], shaded = contact && landCost().groundShader;
  const painted: { x: number; y: number; w: number; h: number; pixels: Uint8ClampedArray }[] = [];
  for (const part of parts) {
    const w = part.w * pxPerTile, h = part.h * pxPerTile, pixels = new Uint8ClampedArray(w * h * 4);
    yield* paintSmoothChunk(pixels, pxPerTile, map, part, theme, contact);
    if (shaded) {
      const near = all.filter((f) => f.x > part.x - 1 && f.x < part.x + part.w + 1 && f.z > part.z - 1 && f.z < part.z + part.h + 1);
      yield* shadeTufts(pixels, pxPerTile, part, near);
    }
    painted.push({ x: (part.x - chunk.x) * pxPerTile, y: (chunk.z + chunk.h - part.z - part.h) * pxPerTile, w, h, pixels });
  }
  return smoothCanvas(scene, name, width, height, (ctx) => {
    ctx.drawImage((picture.getContext() as CanvasRenderingContext2D).canvas, 0, 0);
    for (const { x, y, w, h, pixels } of painted) {
      const image = ctx.createImageData(w, h);
      image.data.set(pixels);
      ctx.putImageData(image, x, y);
    }
  });
}
