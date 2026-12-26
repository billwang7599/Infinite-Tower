import { shortBlades, tallBlades } from "../blades.js";
import { lawn, stand } from "../smooth/growth.js";
import { groundPainters, type GroundPalette } from "../ground.js";
import { TOWN_TILES } from "../kingdom/tiles.js";
import { QUARRY_WORKINGS } from "../quarry/tiles.js";
import type { TileLooks } from "../tiles.js";

const PALETTE: GroundPalette = {
  grass: { base: "#5d5a4c", light: "#6c6758", dark: "#4b493f", blade: "#786a72", tip: "#927f92" },
  tall: { base: "#4c3f52", dark: "#382f3e", mid: "#665270", light: "#86708e", tip: "#b498b8" },
  dirt: { base: "#8a7f70", dark: "#70675c", light: "#a09484", pebble: "#b2a896", edge: "#4a443c" },
  bed: { base: "#5a5340", dark: "#463f30", pebble: "#746c58", stone: "#8d846c", weed: "#46562f", foot: "#2f2a20" },
  wood: { base: "#6a4b30", dark: "#4a3322", light: "#836042", rail: "#3a281b" },
  stone: { base: "#6a6762", dark: "#4b4945", light: "#807c75", moss: "#53663c" },
  pad: { base: "#8a867c", dark: "#5e5b54", light: "#a29d91", rune: "#9ad6cf" },
  petals: ["#a07ab0", "#c29ac8", "#d8c8d8"],
};

const PAINT = groundPainters(PALETTE);

export const MOOR_TILES: TileLooks = {
  grass: { ground: PAINT.grass, props: { kinds: ["tuft"], count: 0.25, scale: 1 }, blades: shortBlades(PALETTE), growth: lawn(1) },
  flowers: { ground: PAINT.flowers, props: { kinds: ["flowers"], count: 2, scale: 1 }, blades: shortBlades(PALETTE, 0.6), growth: lawn(0.9) },
  path: { ground: PAINT.dirt },
  bridge: { ground: PAINT.planks },
  ruinFloor: { ground: PAINT.flagstones },
  tallGrass: { ground: PAINT.tallGrass, props: { kinds: ["tallGrass"], count: 4, scale: 1 }, blades: tallBlades(PALETTE), growth: stand("straw") },
  tree: { ground: PAINT.grass, props: { kinds: ["pine", "deadTree"], count: 1, scale: 0.6 }, blades: shortBlades(PALETTE, 0.5), growth: lawn(0.9) },
  rock: { ground: PAINT.grass, props: { kinds: ["rock"], count: 1, scale: 0.75 }, growth: lawn(0.9) },
  water: { ground: PAINT.riverbed },
  ruinWall: { ground: PAINT.flagstones, props: { kinds: ["ruin"], count: 1, scale: 1 } },
  pad: { ground: PAINT.pad },
  ...TOWN_TILES,
  ...QUARRY_WORKINGS,
};
