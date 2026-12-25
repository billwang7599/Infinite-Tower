import { SPRITE_PX } from "../../gfx/grid.js";
import { FOOT_SHARE } from "./scene.js";

/** The "!" shown over a monster that has seen you: its picture's size, and the empty rows under its tail (drawAlert). */
export const ALERT_TILES = 0.9;
const UNDER_TAIL_PX = 4;
/** Between the head and the tail. */
const GAP_TILES = 0.06;

/**
 * Where the "!" stands for its tail to end just over the head, `headTopPx` rows down a picture `sizeTiles` tall: up along
 * the picture as it leans, so it's over the head from any height.
 */
export function alertSpot(sizeTiles: number, headTopPx: number, leanRad: number): { back: number; up: number } {
  const head = sizeTiles * (1 - FOOT_SHARE - headTopPx / SPRITE_PX);
  const along = head + GAP_TILES - ALERT_TILES * (UNDER_TAIL_PX / SPRITE_PX);
  return { back: along * Math.sin(leanRad), up: along * Math.cos(leanRad) };
}
