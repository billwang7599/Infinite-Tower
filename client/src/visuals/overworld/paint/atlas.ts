import type { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { Rgb } from "../../regions/palette.js";
import { smoothTexture } from "./texture.js";

/**
 * The smooth look's atlases (the town's and the solid props'): the same 8 x 8 cells as the pixel ones, each covering
 * two tiles a side, but painted soft at CELL_PX with a gutter round every cell that carries on its own picture, so
 * filtering and mipmaps never pull in the next cell's colours. A cell's painter is a colour at (s, t), each 0..1 across
 * the cell (t up), and must repeat at the cell's edges, as faces run it on from cell to cell.
 */
export const CELLS_ACROSS = 8;
export const CELL_PX = 64;
export const GUTTER_PX = 4;
const INNER_PX = CELL_PX - 2 * GUTTER_PX;
export const ATLAS_PX = CELL_PX * CELLS_ACROSS;

/** How much of the atlas (0..1 of its width) one tile of a face takes: a cell's painted inside covers two tiles. */
export const SMOOTH_UV_PER_TILE = INNER_PX / ATLAS_PX / 2;

export type CellPaint = (s: number, t: number) => Rgb;

/** Where (s, t) of `cell` falls in the atlas's UVs (v up, as Babylon's). */
export function smoothCellUV(cell: number, s: number, t: number): [number, number] {
  const col = cell % CELLS_ACROSS, row = Math.floor(cell / CELLS_ACROSS);
  const cs = Math.min(1, Math.max(0, s)), ct = Math.min(1, Math.max(0, t));
  const x = col * CELL_PX + GUTTER_PX + cs * INNER_PX, yUp = (CELLS_ACROSS - 1 - row) * CELL_PX + GUTTER_PX + ct * INNER_PX;
  return [x / ATLAS_PX, yUp / ATLAS_PX];
}

const wrap01 = (x: number) => x - Math.floor(x);

/** Paints an atlas's pixels from its cells' painters (cells with none stay a quiet grey). */
export function paintCells(px: Uint8ClampedArray, cells: ReadonlyMap<number, CellPaint>): void {
  for (let y = 0; y < ATLAS_PX; y++) {
    const row = Math.floor(y / CELL_PX), py = y - row * CELL_PX, t = wrap01(1 - (py - GUTTER_PX + 0.5) / INNER_PX);
    for (let x = 0; x < ATLAS_PX; x++) {
      const col = Math.floor(x / CELL_PX), pxx = x - col * CELL_PX, s = wrap01((pxx - GUTTER_PX + 0.5) / INNER_PX);
      const paint = cells.get(row * CELLS_ACROSS + col), c = paint ? paint(s, t) : GREY, o = (y * ATLAS_PX + x) * 4;
      px[o] = c[0] * 255; px[o + 1] = c[1] * 255; px[o + 2] = c[2] * 255; px[o + 3] = 255;
    }
  }
}

const GREY: Rgb = [0.5, 0.5, 0.5];

export function smoothAtlas(scene: Scene, name: string, cells: ReadonlyMap<number, CellPaint>): DynamicTexture {
  return smoothTexture(scene, name, ATLAS_PX, ATLAS_PX, (px) => paintCells(px, cells));
}
