import { SMOOTH_ON } from "../../overworld/smooth.js";
import { shortBlades as pixelShort, tallBlades as pixelTall } from "../blades.js";
import { mistwoodShortBlades, mistwoodTallBlades } from "../smooth/wildBlades.js";
import { groundPainters, type GroundPalette } from "../ground.js";
import { TOWN_TILES } from "../kingdom/tiles.js";
import { QUARRY_WORKINGS } from "../quarry/tiles.js";
import type { TileLooks } from "../tiles.js";

export const MISTWOOD_PALETTE: GroundPalette = {
  grass: { base: "#2f3d2e", light: "#3a4a36", dark: "#263226", blade: "#405238", tip: "#5a6a48" },
  tall: { base: "#27352a", dark: "#1e2a21", mid: "#34473a", light: "#4a5e46", tip: "#7c7a52" },
  dirt: { base: "#655b4a", dark: "#544b3d", light: "#74695a", pebble: "#8a8070", edge: "#1f1b16" },
  bed: { base: "#3a3628", dark: "#2b281e", pebble: "#4d4836", stone: "#5e5844", weed: "#34452a", foot: "#1f1c15" },
  wood: { base: "#4f3d2c", dark: "#33271c", light: "#63503a", rail: "#2a1f16" },
  stone: { base: "#55585a", dark: "#3d4042", light: "#686b6a", moss: "#3f5a3a" },
  pad: { base: "#6e726c", dark: "#474b47", light: "#878b83", rune: "#a4dcc6" },
  petals: ["#9fd8c8", "#c8b6e2", "#d8e6b0"],
};

const PAINT = groundPainters(MISTWOOD_PALETTE);

// Standing grass: the smooth look's soft blades where it's on, else the pixel ones.
const shortBlades = (p: GroundPalette, density = 1) => (SMOOTH_ON ? mistwoodShortBlades(density) : pixelShort(p, density));
const tallBlades = (p: GroundPalette) => (SMOOTH_ON ? mistwoodTallBlades() : pixelTall(p));

export const MISTWOOD_TILES: TileLooks = {
  grass: { ground: PAINT.grass, props: { kinds: ["tuft"], count: 0.25, scale: 1 }, blades: shortBlades(MISTWOOD_PALETTE) },
  flowers: { ground: PAINT.flowers, props: { kinds: ["mushrooms"], count: 2, scale: 1 }, blades: shortBlades(MISTWOOD_PALETTE, 0.6) },
  path: { ground: PAINT.dirt },
  bridge: { ground: PAINT.planks },
  ruinFloor: { ground: PAINT.flagstones },
  tallGrass: { ground: PAINT.tallGrass, props: { kinds: ["reeds"], count: 3, scale: 1 }, blades: tallBlades(MISTWOOD_PALETTE) },
  tree: { ground: PAINT.grass, props: { kinds: ["pine", "pine", "deadTree"], count: 1, scale: 0.65 }, blades: shortBlades(MISTWOOD_PALETTE, 0.5) },
  rock: { ground: PAINT.grass, props: { kinds: ["rock"], count: 1, scale: 0.75 } },
  water: { ground: PAINT.riverbed },
  ruinWall: { ground: PAINT.flagstones, props: { kinds: ["ruin"], count: 1, scale: 1 } },
  pad: { ground: PAINT.pad },
  ...TOWN_TILES,
  ...QUARRY_WORKINGS,
};
