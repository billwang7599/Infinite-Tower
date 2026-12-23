/**
 * What the land draws at each quality tier (visuals/quality.ts picks the tier). Low is the game as it was: no blades,
 * no ground detail. Every cost of the land's effects lives in this one table.
 */
import { quality, type ByTier } from "../quality.js";

export interface LandCost {
  /** Grass tufts on a full lawn tile (BladeLook.density scales it); 0 draws no blades. */
  tuftsPerTile: number;
  /** Tall grass is thicker: its tufts a tile. */
  tallTuftsPerTile: number;
  /** Blades shrink away to nothing toward this far from the camera, tiles. */
  bladeFadeTiles: number;
  /** Baked into the ground's picture as a chunk is built (free while playing): soft edges, occlusion, bounce. */
  groundBake: boolean;
  /** The ground's surface shader: soft patches, bumps catching the light, wet sheen. */
  groundShader: boolean;
  /** Tree crowns' depth, light through and sway. */
  crowns: boolean;
  /** Walkers bend the grass round their feet. */
  pushers: number;
}

export const LAND_COST: ByTier<LandCost> = {
  low: { tuftsPerTile: 0, tallTuftsPerTile: 0, bladeFadeTiles: 0, groundBake: false, groundShader: false, crowns: false, pushers: 0 },
  medium: { tuftsPerTile: 3, tallTuftsPerTile: 7, bladeFadeTiles: 20, groundBake: true, groundShader: false, crowns: true, pushers: 2 },
  high: { tuftsPerTile: 10, tallTuftsPerTile: 14, bladeFadeTiles: 30, groundBake: true, groundShader: true, crowns: true, pushers: 8 },
  ultra: { tuftsPerTile: 16, tallTuftsPerTile: 20, bladeFadeTiles: 34, groundBake: true, groundShader: true, crowns: true, pushers: 8 },
};

/** The land's costs at the tier in force. */
export const landCost = (): LandCost => quality.pick(LAND_COST);
