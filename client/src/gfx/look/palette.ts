/**
 * Colors, Arknights-style: greyed, cool and quiet, with one bright accent per character (the eyes and the
 * accent ramp). Every material is a ramp of six tones (pixels.ts): outline, deep, shadow, base, light, shine.
 * Outlines are a dark shade of the material itself, never black; shadows lean pink on skin and cool elsewhere.
 */
import type { Look } from "@infinite-tower/shared";
import { ITEM_RAMPS } from "../items/items.js";

export type Ramp = readonly [string, string, string, string, string, string];

/** Warm, with red-brown outlines and salmon-pink shadows: skin is the one warm thing on a cool picture. */
export const SKIN = {
  porcelain: ["#8a3a42", "#c67c80", "#eeb1aa", "#fde8de", "#fff4ee", "#ffffff"],
  light: ["#8e3330", "#cb6a62", "#eea08f", "#fddcc7", "#fff0e2", "#fffaf4"],
  tan: ["#7a3326", "#ad5f48", "#d39176", "#efc09f", "#f8d8bd", "#fdeedf"],
  brown: ["#552418", "#86452f", "#a6654b", "#c38968", "#d8a687", "#ecc7ad"],
  dark: ["#33140d", "#5c2e1f", "#78442f", "#955e45", "#ad785d", "#c8987e"],
} as const satisfies Record<string, Ramp>;

/** Townspeople's hair is greyed too: blue-black, ash, wheat, dusty rose. */
export const HAIR = {
  black: ["#111118", "#1c1d26", "#282a35", "#373a48", "#4f5363", "#7d8296"],
  brown: ["#1c1512", "#322521", "#4a3a32", "#655146", "#836e60", "#ad9886"],
  blonde: ["#4f4232", "#857356", "#ab9874", "#cbbb94", "#e3d7b5", "#f7f1de"],
  red: ["#260e11", "#46191d", "#662629", "#843838", "#a1534b", "#c4857a"],
  pink: ["#4a2d37", "#7d5262", "#a07585", "#bf98a6", "#d8bbc5", "#f1e1e6"],
  silver: ["#393e4a", "#6b7383", "#949bab", "#bcc1cd", "#dcdfe7", "#f7f8fa"],
  blue: ["#121925", "#212b40", "#323f5a", "#465674", "#637392", "#97a3bd"],
  green: ["#10201e", "#1d3633", "#2c4c47", "#3f655e", "#5d827a", "#93b0a7"],
} as const satisfies Record<string, Ramp>;

/**
 * Every colour a player's hair can be, richer than the townspeople's: the one table for their figure, their
 * conversation bust and the swatches they pick from.
 */
export const PLAYER_HAIRS = {
  black: ["#161422", "#1e1e2e", "#2a2b3e", "#3a3c50", "#545874", "#7e84a4"],
  brown: ["#2c161e", "#4a2828", "#683e34", "#8c5a44", "#b27c5a", "#deb084"],
  blonde: ["#60362c", "#9e663e", "#cc9654", "#eec474", "#fce09a", "#fff6ce"],
  red: ["#3a0e1c", "#6a1c26", "#982c2c", "#c44438", "#e46c50", "#fca87e"],
  pink: ["#682646", "#a44a6c", "#d2708e", "#f49cb0", "#fec0ca", "#ffe4e4"],
  silver: ["#3e3c56", "#6e6e8c", "#9c9eb8", "#caccdc", "#e6e8f2", "#ffffff"],
  blue: ["#141a3a", "#223464", "#324e8c", "#4a70b4", "#729cd6", "#b0d0f0"],
  green: ["#0e262a", "#18423e", "#266052", "#3e846a", "#68ac88", "#a8d8b0"],
} as const satisfies Record<Look["hairColor"], Ramp>;

/** Iris colors: the brightest thing on a character. The deep tone is the lid's shadow on the iris. */
export const EYES = {
  amber: ["#26150e", "#55301e", "#87502e", "#b8783d", "#dba25a", "#f5d79e"],
  blue: ["#0e1b33", "#1d3e6b", "#2d649c", "#4a90c6", "#82bde3", "#d6edf9"],
  teal: ["#0b2725", "#174842", "#246f62", "#3c9c88", "#76c6b0", "#cdeee4"],
  red: ["#2b0b11", "#591521", "#8b2331", "#bd3b44", "#e06f6b", "#f7c6ba"],
  gold: ["#372407", "#6b450f", "#a06d1b", "#cf9d33", "#eac76a", "#fbedc2"],
  violet: ["#1d1133", "#3b2460", "#5c3c8c", "#8360b6", "#ad90d6", "#e2d6f3"],
  /** The players' dark red, as in their conversation bust. */
  garnet: ["#2c0814", "#4e0f1c", "#6c1722", "#8e1c2b", "#b32c3a", "#f6b0a8"],
} as const satisfies Record<string, Ramp>;

/** Outfit colors: mostly black, grey and white, like Arknights' uniforms. */
export const DYES = {
  soot: ["#09090c", "#131318", "#1d1d24", "#292932", "#3d3d48", "#61616d"],
  ash: ["#1c1d21", "#36383e", "#50535a", "#6c7079", "#8b8f99", "#b2b6c0"],
  chalk: ["#36373d", "#74767f", "#a1a4ad", "#c8cbd2", "#e2e4e9", "#f7f8f9"],
  slate: ["#0e121a", "#1b2230", "#283244", "#3a465b", "#556279", "#808ca1"],
  oxblood: ["#180a0d", "#31151a", "#482025", "#612c31", "#7b4442", "#9f675e"],
  moss: ["#111410", "#1f251b", "#2d3627", "#3f4a36", "#58664a", "#7e8b6b"],
  /**
   * Undyed: the players' tunic, as in their conversation bust, but its darkest two brown where the bust's are mauve,
   * which the overworld's light turned to a purple hem.
   */
  linen: ["#4c3626", "#a88c70", "#d6bea4", "#f6e8ce", "#fffaec", "#ffffff"],
} as const satisfies Record<string, Ramp>;

/** The one bright color on the clothes: trim, cords, piping. */
export const ACCENTS = {
  orange: ["#3a1806", "#6e300c", "#a54d14", "#d9701f", "#f19a48", "#ffd2a0"],
  cyan: ["#06262e", "#0d4a57", "#167384", "#25a2b3", "#5fcbd5", "#c4f1f3"],
  crimson: ["#2e0710", "#5a0f20", "#891a30", "#b82c42", "#da5a66", "#f6b8b8"],
  gold: ["#33230a", "#5f4313", "#8d661e", "#bb912f", "#dbb95b", "#f6e5ad"],
  violet: ["#1e1033", "#3b2063", "#5a3394", "#7d4fc2", "#a684de", "#e1d3f6"],
  white: ["#3a3c44", "#7b7e88", "#aeb1ba", "#d9dbe0", "#eeeff2", "#ffffff"],
} as const satisfies Record<string, Ramp>;

/** What else is the players' own: plain brown trousers, the strap across the chest, and a hair tie that shows on red hair. */
export const PLAYER_WEAR = {
  trousers: ["#241812", "#3c2a20", "#574034", "#75594a", "#93745f", "#b8997f"],
  strap: ["#3a2020", "#56302c", "#8a583e", "#b07a54", "#c89468", "#e0b48a"],
  paleTie: ["#4e3a42", "#887068", "#c4ac94", "#f6e8ce", "#fffaec", "#ffffff"],
} as const satisfies Record<string, Ramp>;

/** Materials every character shares, whatever they picked. Gear brings its own (leather, iron...) here too. */
export const FIXED = {
  /** Lash lines, mouth lines: near black, a little warm. */
  line: ["#140f14", "#251b24", "#382a35", "#4f3c49", "#6f5865", "#9a8590"],
  /** Eye whites: blue-grey in the shade so they don't glare. */
  white: ["#5f6378", "#9da2b8", "#c9cdde", "#eef0f7", "#ffffff", "#ffffff"],
  /** Inside an open mouth. */
  mouth: ["#3e1820", "#682836", "#8a3a48", "#ad5762", "#cc7f86", "#f0bcc0"],
  /** Cheeks. */
  blush: ["#a85a68", "#cf7f88", "#e6a3a6", "#f2c2c0", "#f8d8d4", "#fdeeec"],
  /** Unbleached, gone grey. */
  linen: ["#2c2b2a", "#525050", "#71706d", "#918f8a", "#b0aea8", "#d1cfc9"],
  wool: ["#121216", "#212128", "#2f2f38", "#40404b", "#585864", "#7e7e8a"],
  leather: ["#140e0b", "#251a14", "#36261d", "#4a3428", "#624738", "#856651"],
  /** Tarnished, with a little shine left. */
  brass: ["#251c0c", "#413218", "#5d4823", "#7c6232", "#9d8148", "#cdb577"],
  /** Blades: cold grey, the brightest thing in the arena after the eyes. */
  steel: ["#191c23", "#353b47", "#5c6472", "#8f98a7", "#c4ccd8", "#f2f5fa"],
  /** Gear worn on the overworld's chibi (worn/), in its bag picture's colors (gfx/items/items.ts). */
  crust: ITEM_RAMPS.crust,
  root: ITEM_RAMPS.root,
  canvas: ITEM_RAMPS.canvas,
  greyfur: ITEM_RAMPS.greyfur,
  oxblood: ITEM_RAMPS.oxblood,
  fat: ITEM_RAMPS.fat,
} as const satisfies Record<string, Ramp>;
