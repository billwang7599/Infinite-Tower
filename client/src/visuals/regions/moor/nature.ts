import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import type { GroundLook } from "../../overworld/groundMaterial.js";
import type { Tiles } from "../../overworld/plants/flora.js";
import type { AirByHour } from "../../overworld/ambient/air.js";
import type { TreesHere } from "../../trees/species.js";
import type { TreeName } from "../../trees/treeCatalog.js";
import { CLEAR } from "../../water/clear.js";
import type { WaterLook } from "../../water/water.js";
import type { Ramp } from "../palette.js";

export const MOOR_WATER: WaterLook = { ...CLEAR, body: new Color3(0.1, 0.17, 0.22), murkPerTile: 2, reflectivity: 0.38, rippleSlope: 0.16 };
export const MOOR_GROUND: GroundLook = { pictureBump: 1.8, rollBump: 0.34, patch: 0.12, wet: 0.2 };
/** Its ground from afar (farLand.ts): heather gone grey-green with distance, dusty rose where it's lit. */
const HEATHER: Ramp = { light: "#937f70", mid: "#74705c", shade: "#565b4a" };
export const MOOR_TURF: { ramp: Ramp; tone: number } = { ramp: HEATHER, tone: -0.35 };

/** The wind keeps it low: most of what grew is a stump, which has no picture for far off (trees/farCells.ts), so the
 * land past the walls lies open to the hills, with a bare tree here and there. */
const FEW: readonly TreeName[] = ["tree-stump", "tree-stump", "tree-stump", "tree-stump", "tree-stump", "tree-dead-a", "tree-dead-b"];
export const MOOR_TREES: TreesHere = { tree: FEW, pine: FEW };

export const MOOR_FLORA: Tiles = {
  grass: [{ kind: "dryTuft", chance: 0.55, drift: 4, size: [0.8, 1.4] }, { kind: "seedGrass", chance: 0.3, drift: 6, size: [0.7, 1] },
    { kind: "fern", chance: 0.2, drift: 9, size: [0.5, 0.75] }],
  flowers: [{ kind: "flower0", chance: 0.5, size: [0.6, 0.85] }, { kind: "seedGrass", chance: 0.5, size: [0.7, 1] }],
  rock: [{ kind: "fern", chance: 0.4, size: [0.6, 0.9] }, { kind: "dryTuft", chance: 0.6, size: [0.8, 1.3] }],
  ruinWall: [{ kind: "dryTuft", chance: 0.5, size: [0.8, 1.2] }], ruinFloor: [{ kind: "weed", chance: 0.25, size: [0.7, 1.2] }],
};

export const moorAir: AirByHour = (mix, { day, dark }) => {
  mix.dust = 0.25 * day;
  mix.leaves = 0.1;
  mix.mist = 0.25 + 0.4 * dark;
};
