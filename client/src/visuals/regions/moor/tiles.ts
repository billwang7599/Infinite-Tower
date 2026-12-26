import { shortBlades, tallBlades } from "../blades.js";
import { lawn, stand } from "../smooth/growth.js";
import { groundPainters, type GroundPalette } from "../ground.js";
import { TOWN_TILES } from "../kingdom/tiles.js";
import { QUARRY_WORKINGS } from "../quarry/tiles.js";
import type { TileLooks } from "../tiles.js";

const PALETTE: GroundPalette = {
  grass: { base: "#5d5a4c", light: "#6c6758", dark: "#4b493f", blade: "#6b6a55", tip: "#96776c" },
  tall: { base: "#55503c", dark: "#3d3a2c", mid: "#6f6548", light: "#95865e", tip: "#c4b283" },
  dirt: { base: "#8a7f70", dark: "#70675c", light: "#a09484", pebble: "#b2a896", edge: "#4a443c" },
  bed: { base: "#5a5340", dark: "#463f30", pebble: "#746c58", stone: "#8d846c", weed: "#46562f", foot: "#2f2a20" },
  wood: { base: "#6a4b30", dark: "#4a3322", light: "#836042", rail: "#3a281b" },
  stone: { base: "#6a6762", dark: "#4b4945", light: "#807c75", moss: "#53663c" },
  pad: { base: "#8a867c", dark: "#5e5b54", light: "#a29d91", rune: "#9ad6cf" },
  petals: ["#b98478", "#d3aa9b", "#e2d6c6"],
};

/** Over a walker's ankles, under their knees: deeper than a meadow's lawn, and it still hides nobody. */
const HEATHER_TILES = 0.36;
const PAINT = groundPainters(PALETTE);

export const MOOR_TILES: TileLooks = {
  grass: { ground: PAINT.grass, props: { kinds: ["tuft"], count: 0.25, scale: 1 }, blades: shortBlades(PALETTE), growth: lawn(1, HEATHER_TILES) },
  flowers: { ground: PAINT.flowers, blades: shortBlades(PALETTE, 0.6), growth: lawn(1, HEATHER_TILES) },
  path: { ground: PAINT.dirt },
  bridge: { ground: PAINT.planks },
  ruinFloor: { ground: PAINT.flagstones },
  tallGrass: { ground: PAINT.tallGrass, props: { kinds: ["tallGrass"], count: 4, scale: 1 }, blades: tallBlades(PALETTE), growth: stand("straw") },
  // Past its walls the moor lies open: a bare tree or a stump, one tile in a dozen.
  tree: { ground: PAINT.grass, props: { kinds: ["deadTree", "tree", "pine"], count: 0.08, scale: 0.6 }, blades: shortBlades(PALETTE, 0.5), growth: lawn(0.8, HEATHER_TILES) },
  rock: { ground: PAINT.grass, props: { kinds: ["rock"], count: 1, scale: 0.75 }, growth: lawn(0.9, HEATHER_TILES) },
  water: { ground: PAINT.riverbed },
  ruinWall: { ground: PAINT.grass, props: { kinds: ["ruin"], count: 1, scale: 1 }, growth: lawn(0.7, HEATHER_TILES) },
  pad: { ground: PAINT.pad },
  ...TOWN_TILES,
  ...QUARRY_WORKINGS,
};
