import type { TileKind } from "@infinite-tower/shared";
import { patchAt } from "../../overworld/paint/field.js";
import { mixRgb, RAMPS, type Rgb } from "../palette.js";
import { grassAt, pebbles, SMOOTH_GROUNDS, wildTone, type SmoothGround } from "../smooth/grounds.js";

/** Silver turf, hardly coloured, and paths of white dust. */
const LILAC: Rgb = [0.42, 0.38, 0.52];

const floorAt = (u: number, v: number, lift = 0): Rgb =>
  mixRgb(wildTone(RAMPS.castleStone, lift + 0.25 + patchAt(u * 0.1 + 3.3, v * 0.1 + 7.4) * 0.5), grassAt(u, v, lift + 0.4, false), 0.16);

const grass: SmoothGround = (u, v) => floorAt(u, v);
const flowers: SmoothGround = (u, v) => floorAt(u, v, 0.06);

const tallGrass: SmoothGround = (u, v) =>
  mixRgb(wildTone(RAMPS.castleStone, -0.75 + patchAt(u * 0.3, v * 0.3) * 0.25), LILAC, 0.3);

const path: SmoothGround = (u, v) => pebbles(u, v, wildTone(RAMPS.paleStone, 1.1 + patchAt(u * 0.2, v * 0.2) * 0.4), 0.07, RAMPS.wildStone, 121);

export const LOOMSEND_GROUNDS: Record<TileKind, SmoothGround> = {
  ...SMOOTH_GROUNDS, grass, flowers, tallGrass, path, tree: grass, rock: grass,
};

/** Its grounds whose edge wanders into the next. */
export const LOOMSEND_SOFT: readonly SmoothGround[] = [grass, flowers, tallGrass, path];
