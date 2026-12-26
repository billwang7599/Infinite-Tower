import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import type { GroundLook } from "../../overworld/groundMaterial.js";
import type { Tiles } from "../../overworld/plants/flora.js";
import type { AirByHour } from "../../overworld/ambient/air.js";
import type { TreesHere } from "../../trees/species.js";
import { CLEAR } from "../../water/clear.js";
import type { WaterLook } from "../../water/water.js";
import { RAMPS, type Ramp } from "../palette.js";

export const MERE_WATER: WaterLook = { ...CLEAR, body: new Color3(0.08, 0.27, 0.34), murkPerTile: 0.95, reflectivity: 0.32, rippleSlope: 0.12 };
export const MERE_GROUND: GroundLook = { pictureBump: 1.5, rollBump: 0.22, patch: 0.08, wet: 0.45 };
/** Its ground from afar (farLand.ts). */
export const MERE_TURF: { ramp: Ramp; tone: number } = { ramp: RAMPS.grass, tone: -0.35 };

export const MERE_TREES: TreesHere = {
  tree: ["tree-birch-a", "tree-birch-b", "tree-oak-c", "tree-birch-a"],
};

export const MERE_FLORA: Tiles = {
  grass: [{ kind: "clover", chance: 0.35, drift: 5, size: [0.8, 1.2] }, { kind: "flower3", chance: 0.25, drift: 7, size: [0.7, 0.95] },
    { kind: "seedGrass", chance: 0.3, drift: 6, size: [0.75, 1] }],
  flowers: [{ kind: "clover", chance: 0.3, size: [0.8, 1.2] }],
  tree: [{ kind: "bush", chance: 0.2, size: [0.75, 1.1] }, { kind: "fern", chance: 0.2, size: [0.7, 1] }],
  rock: [{ kind: "fern", chance: 0.4, size: [0.6, 0.9] }], ruinFloor: [{ kind: "weed", chance: 0.3, size: [0.8, 1.3] }],
};

export const mereAir: AirByHour = (mix, { day, dark }) => {
  mix.pollen = 0.4 * day;
  mix.mist = 0.15 + 0.35 * dark;
  mix.fireflies = 0.8 * dark;
};
