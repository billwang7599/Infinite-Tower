import { shortBlades, tallBlades } from "../blades.js";
import { lawn, stand } from "../smooth/growth.js";
import { groundPainters, type GroundPalette } from "../ground.js";
import { TOWN_TILES } from "../kingdom/tiles.js";
import { QUARRY_WORKINGS } from "../quarry/tiles.js";
import type { TileLooks } from "../tiles.js";

const PALETTE: GroundPalette = {
  grass: { base: "#7d7038", light: "#8f8244", dark: "#68602f", blade: "#958646", tip: "#c0a052" },
  tall: { base: "#6b5c28", dark: "#4f4520", mid: "#8a7634", light: "#ab9246", tip: "#d8bd6a" },
  dirt: { base: "#7c5f42", dark: "#644c36", light: "#93734f", pebble: "#a18f78", edge: "#4a3826" },
  bed: { base: "#5a5340", dark: "#463f30", pebble: "#746c58", stone: "#8d846c", weed: "#46562f", foot: "#2f2a20" },
  wood: { base: "#6a4b30", dark: "#4a3322", light: "#836042", rail: "#3a281b" },
  stone: { base: "#6a6762", dark: "#4b4945", light: "#807c75", moss: "#53663c" },
  pad: { base: "#8a867c", dark: "#5e5b54", light: "#a29d91", rune: "#9ad6cf" },
  petals: ["#d98a3a", "#c4543a", "#e6c06c"],
};

const PAINT = groundPainters(PALETTE);

export const ORCHARD_TILES: TileLooks = {
  grass: { ground: PAINT.grass, props: { kinds: ["tuft"], count: 0.25, scale: 1 }, blades: shortBlades(PALETTE), growth: lawn(0.85) },
  // Drifts of windfalls: they're painted on the ground (smooth.ts), so its grass is thin enough to see them in.
  flowers: { ground: PAINT.flowers, blades: shortBlades(PALETTE, 0.3), growth: lawn(0.3, 0.2) },
  path: { ground: PAINT.dirt },
  bridge: { ground: PAINT.planks },
  ruinFloor: { ground: PAINT.flagstones },
  tallGrass: { ground: PAINT.tallGrass, props: { kinds: ["tallGrass"], count: 4, scale: 1 }, blades: tallBlades(PALETTE), growth: stand("meadow") },
  tree: { ground: PAINT.grass, props: { kinds: ["tree"], count: 1, scale: 0.6 }, blades: shortBlades(PALETTE, 0.5), growth: lawn(0.9) },
  rock: { ground: PAINT.grass, props: { kinds: ["rock"], count: 1, scale: 0.75 }, growth: lawn(0.9) },
  water: { ground: PAINT.riverbed },
  ruinWall: { ground: PAINT.flagstones, props: { kinds: ["ruin"], count: 1, scale: 1 } },
  pad: { ground: PAINT.pad },
  ...TOWN_TILES,
  ...QUARRY_WORKINGS,
};
