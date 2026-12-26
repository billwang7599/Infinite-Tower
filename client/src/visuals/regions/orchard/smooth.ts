import type { TileKind } from "@infinite-tower/shared";
import { patchAt } from "../../overworld/paint/field.js";
import { mixRgb, RAMPS, type Rgb } from "../palette.js";
import { earthAt, grassAt, pebbles, SMOOTH_GROUNDS, wildTone, type SmoothGround } from "../smooth/grounds.js";

/** Dry gold grass over warm earth, leaf litter thick under the trees. */
const floorAt = (u: number, v: number, lift = 0): Rgb =>
  mixRgb(grassAt(u, v, lift, false), wildTone(RAMPS.autumn, lift - 0.15 + patchAt(u * 0.13 + 2.2, v * 0.13 + 5.1) * 0.8), 0.6);

const grass: SmoothGround = (u, v) => floorAt(u, v);
const flowers: SmoothGround = (u, v) => floorAt(u, v, 0.06);

const tallGrass: SmoothGround = (u, v) =>
  mixRgb(wildTone(RAMPS.autumn, -0.7 + patchAt(u * 0.3, v * 0.3) * 0.3), wildTone(RAMPS.earth, -0.5), 0.35);

const path: SmoothGround = (u, v) => pebbles(u, v, earthAt(u, v, 0.35), 0.07, RAMPS.wildStone, 121);

export const ORCHARD_GROUNDS: Record<TileKind, SmoothGround> = {
  ...SMOOTH_GROUNDS, grass, flowers, tallGrass, path, tree: grass, rock: grass,
};

/** Its grounds whose edge wanders into the next. */
export const ORCHARD_SOFT: readonly SmoothGround[] = [grass, flowers, tallGrass, path];
