/** The overworld's chibi of a player, seen from any of its eight ways round (gfx/views.ts), turning to the screen's right. */
import type { Look } from "@infinite-tower/shared";
import type { Picture } from "../../gfx/look/art.js";
import { drawChibi } from "../../gfx/look/look.js";
import { drawingFor, WAYS } from "../../gfx/views.js";

export const nextWay = (way: number): number => (way + 1) % WAYS;

/** In the starter clothes. */
export function chibiAt(look: Look, way: number): Picture {
  const { view, side } = drawingFor(way), drawn = drawChibi(look, view, undefined, side === 1);
  // Every turned drawing faces the screen's left.
  return side === 1 ? mirrored(drawn) : drawn;
}

function mirrored({ width, height, rgba }: Picture): Picture {
  const turned = new Uint8ClampedArray(rgba.length);
  for (let i = 0; i < width * height; i++) {
    const x = i % width, from = (i - x + width - 1 - x) * 4;
    turned.set(rgba.subarray(from, from + 4), i * 4);
  }
  return { width, height, rgba: turned };
}
