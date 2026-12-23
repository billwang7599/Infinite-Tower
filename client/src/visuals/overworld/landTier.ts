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
  /** The ground's soft patches, bumps catching the light and wet sheen. */
  groundDetail: boolean;
  /** Walkers bend the grass round their feet. */
  pushers: number;
}

export const LAND_COST: ByTier<LandCost> = {
  low: { tuftsPerTile: 0, tallTuftsPerTile: 0, bladeFadeTiles: 0, groundDetail: false, pushers: 0 },
  medium: { tuftsPerTile: 5, tallTuftsPerTile: 9, bladeFadeTiles: 22, groundDetail: true, pushers: 4 },
  high: { tuftsPerTile: 10, tallTuftsPerTile: 14, bladeFadeTiles: 30, groundDetail: true, pushers: 8 },
  ultra: { tuftsPerTile: 16, tallTuftsPerTile: 20, bladeFadeTiles: 34, groundDetail: true, pushers: 8 },
};

/** The land's costs at the tier in force. */
export const landCost = (): LandCost => quality.pick(LAND_COST);
