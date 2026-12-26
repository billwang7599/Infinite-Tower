import type { TileKind } from "@infinite-tower/shared";
import { patchAt } from "../../overworld/paint/field.js";
import { smoothstep } from "../../overworld/paint/noise.js";
import { mixRgb, RAMPS, type Rgb } from "../palette.js";
import { earthAt, pebbles, SMOOTH_GROUNDS, wildTone, type SmoothGround } from "../smooth/grounds.js";

/** Dark heather and peat, purple in drifts, pale trodden stone on the paths. */
/** The heather's dull purple, as laid. */
const HEATHER: Rgb = [0.34, 0.24, 0.35];

const floorAt = (u: number, v: number, lift = 0): Rgb =>
  mixRgb(mixRgb(wildTone(RAMPS.pine, lift - 0.45), earthAt(u, v, lift - 0.55), 0.55), HEATHER, 0.18 + 0.4 * smoothstep(0.05, 0.4, patchAt(u * 0.12 + 6.3, v * 0.12 + 1.9)));

const grass: SmoothGround = (u, v) => floorAt(u, v);
const flowers: SmoothGround = (u, v) => floorAt(u, v, 0.06);

const tallGrass: SmoothGround = (u, v) =>
  mixRgb(earthAt(u, v, -0.8), HEATHER, 0.35);

const path: SmoothGround = (u, v) => pebbles(u, v, mixRgb(earthAt(u, v, 0.5), wildTone(RAMPS.wildStone, 0.3), 0.5), 0.07, RAMPS.wildStone, 121);

export const MOOR_GROUNDS: Record<TileKind, SmoothGround> = {
  ...SMOOTH_GROUNDS, grass, flowers, tallGrass, path, tree: grass, rock: grass,
};

/** Its grounds whose edge wanders into the next. */
export const MOOR_SOFT: readonly SmoothGround[] = [grass, flowers, tallGrass, path];
