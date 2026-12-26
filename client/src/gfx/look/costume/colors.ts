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
  // Coats and robes dyed a colour of their own, clear of black hair and of the players' outfits.
  leaf: ["#17220f", "#2a3c1c", "#3e562a", "#56753a", "#779457", "#a5bb84"],
  denim: ["#10182e", "#1e2f54", "#2e477a", "#43649c", "#6a89bb", "#a3badb"],
  indigo: ["#11122a", "#1f2146", "#2f3263", "#44487f", "#666a9f", "#9a9dc4"],
  lilac: ["#2e2236", "#523f5f", "#755f85", "#967ea6", "#b5a0c2", "#d8cbe0"],
  tawny: ["#2b1609", "#553016", "#7d4a24", "#a2673a", "#c08b5d", "#dcb692"],
  fleece: ["#5b5147", "#8a7e6d", "#b1a590", "#d2c8b2", "#e8e0cd", "#f7f2e6"],
} as const satisfies Record<string, Ramp>;

/** Townspeople's hair, each a shade of a colour players pick from: their portrait's, so no two redheads are one red. */
export const FOLK_HAIR = {
  ginger: ["#3b1209", "#6e2313", "#a03a1e", "#cc5630", "#e57f52", "#f7b78d"],
  copper: ["#40190a", "#7a3510", "#b05a1a", "#dc832f", "#f2a95a", "#fbd69b"],
  auburn: ["#2a0f0c", "#4f1f18", "#733026", "#964538", "#b56a55", "#d8a08a"],
  scarlet: ["#2f0b0b", "#5d1617", "#8c2222", "#b73430", "#d45e4d", "#efa48c"],
  gold: ["#4f3210", "#8a5f1e", "#bd8c31", "#e3ba4f", "#f3d67f", "#fdf1c2"],
  straw: ["#4d3519", "#80592a", "#b08344", "#d5ad62", "#e9cc8c", "#f9ebc4"],
  azure: ["#0f1c3d", "#1c3568", "#2b5196", "#3f74c0", "#6a9ddb", "#b4d4f3"],
  chestnut: ["#21120d", "#402419", "#5e3726", "#7d4d36", "#9d6e52", "#c7a083"],
  raven: ["#120e19", "#1b1626", "#261f35", "#342a49", "#4d3f69", "#86759f"],
  frost: ["#3a364c", "#6d6784", "#9d97b4", "#c9c4dc", "#e6e2f1", "#fbfaff"],
  umber: ["#14100f", "#251d1c", "#362b2a", "#4a3c3a", "#65544f", "#948079"],
} as const satisfies Record<string, Ramp>;
export type FolkHair = keyof typeof FOLK_HAIR;
export type Dye = keyof typeof COSTUME_COLORS;
