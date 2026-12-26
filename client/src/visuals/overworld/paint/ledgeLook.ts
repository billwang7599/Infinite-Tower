import type { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { RAMPS } from "../../regions/palette.js";
import type { CellPaint } from "./atlas.js";
import { bond } from "./cellKit.js";
import { smoothTexture } from "./texture.js";

/**
 * A raised block's top and sides in the smooth look (the quarry's cut stone, and every ledge's face, the world's edge
 * included): big soft-jointed blocks in the wild stone, one picture to two tiles, filtered and tiled.
 */
const TILE_PX = 128;

const top: CellPaint = bond({ ramp: RAMPS.wildStone, courses: 3, blocks: 2, joint: 0.012, bevel: 0.04, round: 0.03, base: 0.15, spread: 0.35, seed: 81 });
const face: CellPaint = bond({ ramp: RAMPS.wildStone, courses: 4, blocks: 2, joint: 0.012, bevel: 0.04, round: 0.04, base: -0.05, spread: 0.35, seed: 83 });

function tile(scene: Scene, name: string, paint: CellPaint): DynamicTexture {
  return smoothTexture(scene, name, TILE_PX, TILE_PX, (px) => {
    for (let y = 0; y < TILE_PX; y++) {
      for (let x = 0; x < TILE_PX; x++) {
        const c = paint((x + 0.5) / TILE_PX, 1 - (y + 0.5) / TILE_PX), o = (y * TILE_PX + x) * 4;
        px[o] = c[0] * 255; px[o + 1] = c[1] * 255; px[o + 2] = c[2] * 255; px[o + 3] = 255;
      }
    }
  }, true);
}

export const smoothLedgeTextures = (scene: Scene): [DynamicTexture, DynamicTexture] =>
  [tile(scene, "cut-top", top), tile(scene, "cut-face", face)];
