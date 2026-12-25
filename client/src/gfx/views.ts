/**
 * The ways an overworld sprite is drawn, turned from facing us to facing away; the ones between are drawn facing the
 * screen's right and mirrored for the left. Eight ways round from five drawings.
 */
export const SPRITE_VIEWS = ["front", "frontQuarter", "side", "backQuarter", "back"] as const;
export type SpriteView = (typeof SPRITE_VIEWS)[number];

/** Eight ways round: 0 facing us, 2 the screen's right, 4 away, 6 its left. */
export const WAYS = 8;

/** The drawing for one of the eight ways, and which side it's turned to: 1 the right, as drawn, -1 mirrored, 0 neither. */
export function drawingFor(seen: number): { view: SpriteView; side: 1 | -1 | 0 } {
  const half = WAYS / 2;
  return { view: SPRITE_VIEWS[seen <= half ? seen : WAYS - seen]!, side: seen % half === 0 ? 0 : seen < half ? 1 : -1 };
}
