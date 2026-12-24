import type { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { Rect, Theme, WorldMap } from "@infinite-tower/shared";
import { PX_PER_TILE } from "../../gfx/grid.js";
import { paintSmoothChunk } from "../regions/smooth/paintChunk.js";
import { finishChunkGround, paintGround, type LooksAt } from "../regions/tiles.js";
import { tileLooksOf } from "../regions/index.js";
import { pixelCanvas } from "../sprites.js";
import { growBlades } from "./blades.js";
import { landCost } from "./landTier.js";
import { smoothTexture } from "./paint/texture.js";
import { Pen } from "./props.js";
import { shadeTufts } from "./tuftShade.js";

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

/** The smooth look's ground: painted point by point, then mipmapped and filtered (paint/texture.ts). */
export function* smoothChunkCanvas(
  scene: Scene, name: string, map: WorldMap, chunk: Rect, theme: Theme, ground: { pxPerTile: number; contact: boolean },
): Generator<void, DynamicTexture> {
  const w = chunk.w * ground.pxPerTile, h = chunk.h * ground.pxPerTile, pixels = new Uint8ClampedArray(w * h * 4);
  yield* paintSmoothChunk(pixels, ground.pxPerTile, map, chunk, theme, ground.contact);
  // The same tufts grassChunk.ts plants: they're seeded by tile. Not on Medium, whose tufts fade out near by and would
  // leave their shades lying about as dark spots.
  if (ground.contact && landCost().groundShader) {
    const tufts = yield* growBlades(map, chunk, tileLooksOf(map), landCost());
    yield* shadeTufts(pixels, ground.pxPerTile, chunk, tufts.values());
  }
  return smoothTexture(scene, name, w, h, (px) => px.set(pixels));
}
