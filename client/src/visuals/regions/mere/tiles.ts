import { shortBlades, tallBlades } from "../blades.js";
import { lawn, stand } from "../smooth/growth.js";
import { groundPainters, type GroundPalette } from "../ground.js";
import { TOWN_TILES } from "../kingdom/tiles.js";
import { QUARRY_WORKINGS } from "../quarry/tiles.js";
import type { TileLooks } from "../tiles.js";

const PALETTE: GroundPalette = {
  grass: { base: "#557a4a", light: "#648a55", dark: "#466840", blade: "#6f925a", tip: "#93a86a" },
  tall: { base: "#3c6250", dark: "#2d4c40", mid: "#52806a", light: "#74a084", tip: "#b2c090" },
  dirt: { base: "#8d7a5c", dark: "#74644c", light: "#a3906e", pebble: "#b8ab92", edge: "#5a4c38" },
  bed: { base: "#5a5340", dark: "#463f30", pebble: "#746c58", stone: "#8d846c", weed: "#46562f", foot: "#2f2a20" },
  wood: { base: "#6a4b30", dark: "#4a3322", light: "#836042", rail: "#3a281b" },
  stone: { base: "#6a6762", dark: "#4b4945", light: "#807c75", moss: "#53663c" },
  pad: { base: "#8a867c", dark: "#5e5b54", light: "#a29d91", rune: "#9ad6cf" },
  petals: ["#e8e4f0", "#8eb0d8", "#f0d890"],
};

const PAINT = groundPainters(PALETTE);

export const MERE_TILES: TileLooks = {
  grass: { ground: PAINT.grass, props: { kinds: ["tuft"], count: 0.25, scale: 1 }, blades: shortBlades(PALETTE), growth: lawn(1) },
  flowers: { ground: PAINT.flowers, props: { kinds: ["flowers"], count: 2, scale: 1 }, blades: shortBlades(PALETTE, 0.6), growth: lawn(0.9) },
  path: { ground: PAINT.dirt },
  bridge: { ground: PAINT.planks },
  ruinFloor: { ground: PAINT.flagstones },
  tallGrass: { ground: PAINT.tallGrass, props: { kinds: ["reeds"], count: 4, scale: 1 }, blades: tallBlades(PALETTE), growth: stand("reed") },
  tree: { ground: PAINT.grass, props: { kinds: ["tree", "tree", "pine"], count: 1, scale: 0.6 }, blades: shortBlades(PALETTE, 0.5), growth: lawn(0.9) },
  rock: { ground: PAINT.grass, props: { kinds: ["rock"], count: 1, scale: 0.75 }, growth: lawn(0.9) },
  water: { ground: PAINT.riverbed },
  ruinWall: { ground: PAINT.flagstones, props: { kinds: ["ruin"], count: 1, scale: 1 } },
  pad: { ground: PAINT.pad },
  ...TOWN_TILES,
  ...QUARRY_WORKINGS,
};
