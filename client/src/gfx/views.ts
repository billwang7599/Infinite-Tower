/**
 * The ways an overworld sprite is drawn, turned from facing us to facing away; the ones between are drawn facing the
 * screen's right and mirrored for the left. Eight ways round from five drawings.
 */
export const SPRITE_VIEWS = ["front", "frontQuarter", "side", "backQuarter", "back"] as const;
export type SpriteView = (typeof SPRITE_VIEWS)[number];
