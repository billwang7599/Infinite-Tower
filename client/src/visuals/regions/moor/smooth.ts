import type { TileKind } from "@infinite-tower/shared";
import { noiseAt, patchAt } from "../../overworld/paint/field.js";
import { smoothstep } from "../../overworld/paint/noise.js";
import { mixRgb, RAMPS, scaleRgb, type Rgb } from "../palette.js";
import { earthAt, pebbles, SMOOTH_GROUNDS, wildTone, type SmoothGround } from "../smooth/grounds.js";

/** Low heather over peat: grey-green, and dusty rose in broad drifts where it's in bloom; pale trodden grit on the paths.
 * Its rose is never bluer than it's green, or the shade and the moon draw it violet. */
const HEATH: Rgb = [0.365, 0.39, 0.325], BLOOM: Rgb = [0.58, 0.43, 0.385], PEAT: Rgb = [0.29, 0.27, 0.22];

/** How far in bloom a spot is: big drifts, frayed at their edges. */
const bloomAt = (u: number, v: number) =>
  smoothstep(-0.2, 0.2, patchAt(u * 0.11 + 6.3, v * 0.11 + 1.9) + (noiseAt(u * 1.7 + 2, v * 1.7 + 5) - 0.5) * 0.3);

const floorAt = (u: number, v: number, lift = 0): Rgb => {
  const mottled = mixRgb(HEATH, PEAT, 0.5 * smoothstep(0.52, 0.8, noiseAt(u * 0.9 + 8, v * 0.9 + 3)));
  return scaleRgb(mixRgb(mottled, BLOOM, 0.8 * bloomAt(u, v)), 1 + lift + patchAt(u * 0.3, v * 0.3) * 0.25);
};

const grass: SmoothGround = (u, v) => floorAt(u, v);
const flowers: SmoothGround = (u, v) => floorAt(u, v, 0.06);

const tallGrass: SmoothGround = (u, v) => mixRgb(floorAt(u, v), PEAT, 0.6);

const path: SmoothGround = (u, v) => pebbles(u, v, mixRgb(earthAt(u, v, 0.5), wildTone(RAMPS.wildStone, 0.35), 0.68), 0.07, RAMPS.wildStone, 121);

export const MOOR_GROUNDS: Record<TileKind, SmoothGround> = {
  ...SMOOTH_GROUNDS, grass, flowers, tallGrass, path, tree: grass, rock: grass, ruinWall: grass,
};

/** Its grounds whose edge wanders into the next. */
export const MOOR_SOFT: readonly SmoothGround[] = [grass, flowers, tallGrass, path];
