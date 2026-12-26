import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import type { GroundLook } from "../../overworld/groundMaterial.js";
import type { Tiles } from "../../overworld/plants/flora.js";
import type { AirByHour } from "../../overworld/ambient/air.js";
import type { TreesHere } from "../../trees/species.js";
import { CLEAR } from "../../water/clear.js";
import type { WaterLook } from "../../water/water.js";
import { RAMPS, type Ramp } from "../palette.js";

export const ORCHARD_WATER: WaterLook = { ...CLEAR, murkPerTile: 1.5, bed: new Color3(0.5, 0.52, 0.34) };
export const ORCHARD_GROUND: GroundLook = { pictureBump: 1.6, rollBump: 0.28, patch: 0.1, wet: 0 };
/** Its ground from afar (farLand.ts). */
export const ORCHARD_TURF: { ramp: Ramp; tone: number } = { ramp: RAMPS.autumn, tone: -0.35 };

/** Turned fruit trees, a bare one here and there that didn't last; nothing green left to read as a wood. */
export const ORCHARD_TREES: TreesHere = {
  tree: [
    "tree-autumn-a", "tree-autumn-a", "tree-autumn-a", "tree-autumn-a", "tree-autumn-a", "tree-autumn-a", "tree-autumn-a", "tree-dead-b",
  ],
};

export const ORCHARD_FLORA: Tiles = {
  grass: [{ kind: "seedGrass", chance: 0.5, drift: 6, size: [0.75, 1.05] }, { kind: "dryTuft", chance: 0.25, drift: 5, size: [0.7, 1.1] }],
  flowers: [{ kind: "mushroom1", chance: 0.3, size: [0.7, 1] }],
  tree: [{ kind: "berryBush", chance: 0.16, size: [0.7, 1] }, { kind: "dryTuft", chance: 0.4, size: [0.8, 1.2] }],
  rock: [{ kind: "dryTuft", chance: 0.5, size: [0.8, 1.2] }], ruinFloor: [{ kind: "weed", chance: 0.35, size: [0.8, 1.4] }],
};

export const orchardAir: AirByHour = (mix, { day, dark }) => {
  mix.leaves = 1;
  mix.pollen = 0.35 * day;
  mix.fireflies = 0.35 * dark;
};
