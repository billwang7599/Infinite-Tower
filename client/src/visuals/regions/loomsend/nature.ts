import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import type { GroundLook } from "../../overworld/groundMaterial.js";
import type { Tiles } from "../../overworld/plants/flora.js";
import type { AirByHour } from "../../overworld/ambient/air.js";
import type { TreeName } from "../../trees/treeCatalog.js";
import type { TreesHere } from "../../trees/species.js";
import { CLEAR } from "../../water/clear.js";
import type { WaterLook } from "../../water/water.js";
import { RAMPS, type Ramp } from "../palette.js";

export const LOOMSEND_WATER: WaterLook = { ...CLEAR, body: new Color3(0.4, 0.47, 0.51), bed: new Color3(0.66, 0.68, 0.68), murkPerTile: 1.2, reflectivity: 0.5, rippleSlope: 0.03,
  waveHeightTiles: 0.002, foamTiles: 0 };
export const LOOMSEND_GROUND: GroundLook = { pictureBump: 1, rollBump: 0.08, patch: 0.04, wet: 0.1 };
/** Its ground from afar (farLand.ts). */
export const LOOMSEND_TURF: { ramp: Ramp; tone: number } = { ramp: RAMPS.castleStone, tone: 0.45 };

/** One tree, over and over, near and far: bare and pale, as if somebody had made one and copied it. */
const COPIED: readonly TreeName[] = ["tree-dead-a"];
export const LOOMSEND_TREES: TreesHere = { tree: COPIED, pine: COPIED, deadTree: COPIED };

export const LOOMSEND_FLORA: Tiles = {
  grass: [{ kind: "flower0", chance: 0.12, drift: 7, size: [0.7, 0.95] }],
  flowers: [{ kind: "flower0", chance: 0.95, size: [0.85, 1.1] }],
};

export const loomsendAir: AirByHour = (mix, { day, dark }) => {
  mix.mist = 0.6 + 0.3 * dark;
  mix.dust = 0.3 * day;
};
