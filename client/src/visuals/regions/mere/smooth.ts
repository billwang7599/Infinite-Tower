import type { TileKind } from "@infinite-tower/shared";
import { patchAt } from "../../overworld/paint/field.js";
import { mixRgb, RAMPS, type Rgb } from "../palette.js";
import { earthAt, grassAt, pebbles, SMOOTH_GROUNDS, wildTone, type SmoothGround } from "../smooth/grounds.js";

/** Soft green shore grass, pale sandy paths. */
const floorAt = (u: number, v: number, lift = 0): Rgb =>
  mixRgb(grassAt(u, v, lift), wildTone(RAMPS.water, lift + 0.1), 0.14);

const grass: SmoothGround = (u, v) => floorAt(u, v);
const flowers: SmoothGround = (u, v) => floorAt(u, v, 0.06);

const tallGrass: SmoothGround = (u, v) =>
  mixRgb(wildTone(RAMPS.grass, -0.6 + patchAt(u * 0.3, v * 0.3) * 0.3), wildTone(RAMPS.water, -0.5), 0.25);

const path: SmoothGround = (u, v) => pebbles(u, v, mixRgb(earthAt(u, v, 0.6), wildTone(RAMPS.paleStone, 0), 0.45), 0.07, RAMPS.wildStone, 121);

export const MERE_GROUNDS: Record<TileKind, SmoothGround> = {
  ...SMOOTH_GROUNDS, grass, flowers, tallGrass, path, tree: grass, rock: grass,
};

/** Its grounds whose edge wanders into the next. */
export const MERE_SOFT: readonly SmoothGround[] = [grass, flowers, tallGrass, path];
