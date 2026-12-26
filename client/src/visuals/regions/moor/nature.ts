import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import type { GroundLook } from "../../overworld/groundMaterial.js";
import type { Tiles } from "../../overworld/plants/flora.js";
import type { AirByHour } from "../../overworld/ambient/air.js";
import type { TreesHere } from "../../trees/species.js";
import { CLEAR } from "../../water/clear.js";
import type { WaterLook } from "../../water/water.js";
import { RAMPS, type Ramp } from "../palette.js";

export const MOOR_WATER: WaterLook = { ...CLEAR, body: new Color3(0.1, 0.17, 0.22), murkPerTile: 2, reflectivity: 0.38, rippleSlope: 0.16 };
export const MOOR_GROUND: GroundLook = { pictureBump: 1.8, rollBump: 0.34, patch: 0.12, wet: 0.2 };
/** Its ground from afar (farLand.ts). */
export const MOOR_TURF: { ramp: Ramp; tone: number } = { ramp: RAMPS.earth, tone: -0.75 };

export const MOOR_TREES: TreesHere = {
  tree: ["tree-dead-a", "tree-pine-c", "tree-dead-b"],
};

export const MOOR_FLORA: Tiles = {
  grass: [{ kind: "flower2", chance: 0.75, drift: 6, size: [0.6, 0.95] }, { kind: "dryTuft", chance: 0.5, drift: 4, size: [0.7, 1.3] }],
  flowers: [{ kind: "flower2", chance: 0.8, size: [0.7, 1] }],
  rock: [{ kind: "dryTuft", chance: 0.6, size: [0.8, 1.3] }, { kind: "flower2", chance: 0.4, size: [0.7, 0.95] }],
  tree: [{ kind: "dryTuft", chance: 0.4, size: [0.8, 1.2] }], ruinFloor: [{ kind: "weed", chance: 0.25, size: [0.7, 1.2] }],
};

export const moorAir: AirByHour = (mix, { day, dark }) => {
  mix.dust = 0.25 * day;
  mix.leaves = 0.1;
  mix.mist = 0.25 + 0.4 * dark;
};
