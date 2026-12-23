import type { GroundPaint } from "../tiles.js";

/**
 * The castle hall's floor: one big polished slab a tile, laid in a calm chequer of two pale marbles (by the tile's
 * place, so it runs on across chunks), each slab a hair lighter or darker than its kind, with a thin joint, the odd
 * grey vein running across it and a few flecks. Big quiet shapes for the light to fall on, not a busy pattern repeated
 * every tile.
 */
const T = 16;
const LIGHT = ["#cbc4b6", "#c7c0b2", "#cec7ba"] as const;
const DARK = ["#aea697", "#aaa293", "#b2aa9b"] as const;
const JOINT = "#958d7f", VEIN = "#a0988a", VEIN_ON_DARK = "#9a9284";
const FLECK = { light: "#d4cec2", dark: "#a59d8f" };

export const marble: GroundPaint = (pen, x, y, rand) => {
  const dark = (Math.floor(x / T) + Math.floor(y / T)) % 2 === 1;
  const tones = dark ? DARK : LIGHT, base = tones[Math.floor(rand() * tones.length)]!;
  pen.rect(x, y, T, T, base);
  // The joint along two sides: the next slab's other two sides close the grid.
  pen.rect(x, y, T, 1, JOINT);
  pen.rect(x, y, 1, T, JOINT);
  if (rand() < 0.2) {
    // A vein: a stepped line across the slab, one pixel wide.
    let vx = 2 + Math.floor(rand() * 6), vy = 2 + Math.floor(rand() * 4);
    const length = 6 + Math.floor(rand() * 7), way = rand() < 0.5 ? 1 : -1;
    for (let i = 0; i < length && vx > 1 && vx < T - 1 && vy < T - 1; i++) {
      pen.rect(x + vx, y + vy, 1, 1, dark ? VEIN_ON_DARK : VEIN);
      if (rand() < 0.6) vx += way;
      else vy += 1;
    }
  }
  for (let i = 0; i < 4; i++) {
    pen.rect(x + 2 + Math.floor(rand() * 12), y + 2 + Math.floor(rand() * 12), 1, 1, rand() < 0.5 ? FLECK.light : FLECK.dark);
  }
};
