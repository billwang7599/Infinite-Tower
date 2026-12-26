import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import type { GroundLook } from "../../overworld/groundMaterial.js";
import type { Tiles } from "../../overworld/plants/flora.js";
import type { AirByHour } from "../../overworld/ambient/air.js";
import type { TreesHere } from "../../trees/species.js";
import { CLEAR } from "../../water/clear.js";
import type { WaterLook } from "../../water/water.js";
import { RAMPS, type Ramp } from "../palette.js";

export const LOOMSEND_WATER: WaterLook = { ...CLEAR, body: new Color3(0.26, 0.34, 0.4), bed: new Color3(0.6, 0.62, 0.62), murkPerTile: 1.2, reflectivity: 0.44, rippleSlope: 0.05,
  waveHeightTiles: 0.002, foamTiles: 0 };
export const LOOMSEND_GROUND: GroundLook = { pictureBump: 1.2, rollBump: 0.12, patch: 0.05, wet: 0.15 };
/** Its ground from afar (farLand.ts). */
export const LOOMSEND_TURF: { ramp: Ramp; tone: number } = { ramp: RAMPS.castleStone, tone: 0.1 };

export const LOOMSEND_TREES: TreesHere = {
  tree: ["tree-birch-a", "tree-birch-b"], pine: ["tree-cypress-a"],
};

export const LOOMSEND_FLORA: Tiles = {
  grass: [{ kind: "mushroom1", chance: 0.06, drift: 7, size: [0.7, 1.1] }],
  flowers: [{ kind: "mushroom2", chance: 0.35, size: [0.7, 1.1] }],
  rock: [{ kind: "dryTuft", chance: 0.4, size: [0.7, 1.1] }], ruinFloor: [{ kind: "weed", chance: 0.1, size: [0.6, 1] }],
};

export const loomsendAir: AirByHour = (mix, { day, dark }) => {
  mix.mist = 0.6 + 0.3 * dark;
  mix.dust = 0.3 * day;
};
