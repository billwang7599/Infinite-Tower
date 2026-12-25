/** The overworld's chibi of a player, drawn from any of its eight ways round, turning to the screen's right. */
import type { Look } from "@infinite-tower/shared";
import { SPRITE_PX } from "../../../gfx/grid.js";
import { VIEWS } from "../../../gfx/look/art.js";
import { chibiDraw } from "../../../visuals/characters.js";
import { drawingFor } from "../../../visuals/overworld/turning.js";
import type { Px } from "../../../visuals/sprites.js";

/** 0 faces us. */
export const WAYS_ROUND = 8;
export const nextWay = (way: number): number => (way + 1) % WAYS_ROUND;

/** Its drawing is this many pixels square. */
export const CHIBI_PX = VIEWS.chibi.width;

/** In the starter clothes. */
export function drawChibiAt(look: Look, way: number, px: Px): void {
  const { view, side } = drawingFor(way);
  const scale = CHIBI_PX / SPRITE_PX;
  chibiDraw(look, view)((x, y, w, h, color) =>
    px((side === -1 ? SPRITE_PX - x - w : x) * scale, y * scale, w * scale, h * scale, color));
}
