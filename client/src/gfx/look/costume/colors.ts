/**
 * Colours only the chibi has: skin whose lines are a soft brown (at this size red ones read as lipstick), and what
 * costumes are made of beyond palette.ts. Gold's outline is still gold, so a crown a few pixels tall doesn't go black.
 */
import type { Look } from "@infinite-tower/shared";
import { SKIN, type Ramp } from "../palette.js";

/** The outline and the deep tone; the rest is the palette's. */
const SOFT_LINES = {
  porcelain: ["#a1716b", "#cd948c"],
  light: ["#a26a58", "#d08c78"],
  tan: ["#8a563f", "#b57658"],
  brown: ["#63392a", "#895039"],
  dark: ["#422519", "#613626"],
} as const satisfies Record<Look["skin"], readonly [string, string]>;

export const chibiSkin = (skin: Look["skin"]): Ramp => {
  const [line, deep] = SOFT_LINES[skin], [, , ...rest] = SKIN[skin];
  return [line, deep, ...rest];
};

export const COSTUME_COLORS = {
  gilt: ["#6e4712", "#94681f", "#bd8b2c", "#dfae42", "#f5d271", "#fff3bd"],
  hide: ["#25160f", "#43291b", "#5f3d29", "#7d553a", "#9b7252", "#bf9a77"],
  fur: ["#2f231d", "#4f3b2f", "#705745", "#927660", "#b29a82", "#d4c1a9"],
  // Crimson and orange for big patches of cloth, quieter than the accents (ART.md: no bright, saturated clothes).
  madder: ["#2c0a11", "#52151f", "#79212e", "#a03341", "#bd5a61", "#dc9a98"],
  rust: ["#3a1a0b", "#642e12", "#91481d", "#bd662f", "#d68c55", "#efbd92"],
  // Violet for a whole robe, quieter too.
  plum: ["#1a1026", "#2f1f45", "#463064", "#5f4484", "#8067a4", "#b3a1cc"],
  fleece: ["#5b5147", "#8a7e6d", "#b1a590", "#d2c8b2", "#e8e0cd", "#f7f2e6"],
} as const satisfies Record<string, Ramp>;
