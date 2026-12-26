import { shortBlades, tallBlades } from "../blades.js";
import { lawn, stand } from "../smooth/growth.js";
import { groundPainters, type GroundPalette } from "../ground.js";
import { TOWN_TILES } from "../kingdom/tiles.js";
import { QUARRY_WORKINGS } from "../quarry/tiles.js";
import type { TileLooks } from "../tiles.js";

const PALETTE: GroundPalette = {
  grass: { base: "#9a9ca4", light: "#aaacb4", dark: "#888a94", blade: "#b4b6be", tip: "#cccdd6" },
  tall: { base: "#77748c", dark: "#5e5c72", mid: "#9390a8", light: "#b4b0c6", tip: "#dcd8ea" },
  dirt: { base: "#c8c4bc", dark: "#b0aca6", light: "#dad6ce", pebble: "#e8e6e0", edge: "#8c8a88" },
  bed: { base: "#5a5340", dark: "#463f30", pebble: "#746c58", stone: "#8d846c", weed: "#46562f", foot: "#2f2a20" },
  wood: { base: "#6a4b30", dark: "#4a3322", light: "#836042", rail: "#3a281b" },
  stone: { base: "#6a6762", dark: "#4b4945", light: "#807c75", moss: "#53663c" },
  pad: { base: "#8a867c", dark: "#5e5b54", light: "#a29d91", rune: "#9ad6cf" },
  petals: ["#d8c8ec", "#f0ecf8"],
};

const PAINT = groundPainters(PALETTE);

export const LOOMSEND_TILES: TileLooks = {
  grass: { ground: PAINT.grass, props: { kinds: ["tuft"], count: 0.25, scale: 1 }, blades: shortBlades(PALETTE), growth: lawn(1) },
  flowers: { ground: PAINT.flowers, props: { kinds: ["mushrooms"], count: 2, scale: 1 }, blades: shortBlades(PALETTE, 0.6), growth: lawn(0.9) },
  path: { ground: PAINT.dirt },
  bridge: { ground: PAINT.planks },
  ruinFloor: { ground: PAINT.flagstones },
  tallGrass: { ground: PAINT.tallGrass, props: { kinds: ["tallGrass"], count: 4, scale: 1 }, blades: tallBlades(PALETTE), growth: stand("straw") },
  tree: { ground: PAINT.grass, props: { kinds: ["tree", "pine"], count: 1, scale: 0.6 }, blades: shortBlades(PALETTE, 0.5), growth: lawn(0.9) },
  rock: { ground: PAINT.grass, props: { kinds: ["rock"], count: 1, scale: 0.75 }, growth: lawn(0.9) },
  water: { ground: PAINT.riverbed },
  ruinWall: { ground: PAINT.flagstones, props: { kinds: ["ruin"], count: 1, scale: 1 } },
  pad: { ground: PAINT.pad },
  ...TOWN_TILES,
  ...QUARRY_WORKINGS,
};
