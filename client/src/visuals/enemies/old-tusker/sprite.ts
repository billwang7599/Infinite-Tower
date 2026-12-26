import { BOAR_COLOURS, boarSpriteIn } from "../wild-boar/sprite.js";

/** Bigger on the map too, so it is told from a boar before it is met. */
export const oldTuskerSprite = { ...boarSpriteIn({ ...BOAR_COLOURS, hide: "#6a625a", hideHi: "#8a8176", dark: "#7a6840" }), sizeTiles: 2.6 };
