import type { TileKind } from "@infinite-tower/shared";
import { noiseAt, patchAt } from "../../overworld/paint/field.js";
import { hash2, smoothstep } from "../../overworld/paint/noise.js";
import { mixRgb, RAMPS, type Rgb } from "../palette.js";
import { flagstone } from "../smooth/stones.js";
import {
  earthAt, grassAt, pebbles, SMOOTH_GROUNDS, stoneColour, wildTone, type SmoothGround,
} from "../smooth/grounds.js";

/**
 * Mistwood in the smooth look: the same ramps as the Grass Field, laid as a drowned wood's floor: the grass leans to
 * the pine ramp, needle litter lies in big soft drifts, paths are wet earth, the mire's bed is peat, the ruins mossy.
 * Never darker by hand: the wood's grey-green light (its mood) makes it gloomy.
 */

/** The wood floor: grass leaning cool, with drifts of needle litter where the trees shed. */
const floorAt = (u: number, v: number, lift = 0): Rgb => {
  const lawn = grassAt(u, v, lift + 0.1, false);
  const cool = wildTone(RAMPS.pine, lift + 0.15 + patchAt(u * 0.11 + 4.2, v * 0.11 + 1.3) * 0.7);
  const litter = earthAt(u, v, lift - 0.45);
  const drift = smoothstep(0.08, 0.3, patchAt(u * 0.16 + 7.7, v * 0.16 + 2.2));
  return mixRgb(mixRgb(lawn, cool, 0.55), litter, drift * 0.45);
};

const grass: SmoothGround = (u, v) => floorAt(u, v);

const PETALS: readonly Rgb[] = [wildTone(RAMPS.water, 1.4), wildTone(RAMPS.plaster, 1.3)];

/** The mushroom glades: the floor with a few pale cool petals, sparser than a meadow's. */
const flowers: SmoothGround = (u, v) => {
  const base = floorAt(u, v, 0.05);
  const cell = 0.3, gx = Math.floor(u / cell), gy = Math.floor(v / cell);
  if (hash2(gx, gy, 81) > 0.25) return base;
  const cx = (gx + 0.25 + hash2(gx, gy, 82) * 0.5) * cell, cy = (gy + 0.25 + hash2(gx, gy, 83) * 0.5) * cell;
  const d = Math.hypot(u - cx, v - cy), r = 0.03 + hash2(gx, gy, 84) * 0.015;
  return mixRgb(base, PETALS[hash2(gx, gy, 85) < 0.6 ? 0 : 1]!, 1 - smoothstep(r * 0.6, r, d));
};

/** Under the reeds: a deep, even green, so the bright blades over it read as one stand. */
const tallGrass: SmoothGround = (u, v) =>
  mixRgb(wildTone(RAMPS.pine, -0.55 + patchAt(u * 0.3, v * 0.3) * 0.3), wildTone(RAMPS.leaves, -0.3), 0.35);

/** Wet earth: paler than the floor, so a path reads at night, with darker damp hollows and a few stones. */
const path: SmoothGround = (u, v) => {
  const damp = smoothstep(0.05, 0.35, patchAt(u * 0.35 + 1.1, v * 0.35 + 6.6));
  const earth = mixRgb(earthAt(u, v, 0.85), wildTone(RAMPS.wildStone, 0.1), damp * 0.3);
  return pebbles(u, v, earth, 0.06, RAMPS.wildStone, 91);
};

/** The mire's bed: peat and drowned grass, seen through the dark water. */
const mire: SmoothGround = (u, v) => {
  const peat = mixRgb(wildTone(RAMPS.earth, -0.9 + patchAt(u * 0.25, v * 0.25) * 0.5), wildTone(RAMPS.pine, -0.8), 0.4);
  const weed = smoothstep(0.1, 0.25, patchAt(u * 0.9 + 3.3, v * 0.9 + 8.8));
  return pebbles(u, v, mixRgb(peat, wildTone(RAMPS.pine, -0.3), weed * 0.4), 0.1, RAMPS.wildStone, 93);
};

/** The ruins' floor: the wild flagstones, moss gathered in the joints and in soft patches. */
const ruinFloor: SmoothGround = (u, v) => {
  const hit = flagstone(u, v, 0.8, 23);
  const stone = stoneColour(hit, RAMPS.wildStone, -0.05 + patchAt(u * 0.1, v * 0.1) * 0.5, 0.45, 0.03, 0.08);
  const moss = 1 - smoothstep(0.02, 0.09, hit.inside) * (1 - smoothstep(0.15, 0.3, patchAt(u * 0.4, v * 0.4) + noiseAt(u * 2, v * 2) * 0.2));
  return mixRgb(stone, wildTone(RAMPS.pine, -0.1 + (noiseAt(u * 3, v * 3) - 0.5) * 0.3), moss * 0.75);
};

export const MISTWOOD_GROUNDS: Record<TileKind, SmoothGround> = {
  ...SMOOTH_GROUNDS, grass, flowers, tallGrass, path, tree: grass, rock: grass, water: mire, ruinFloor, ruinWall: ruinFloor,
  cart: path, crane: path, fence: grass,
};

/** Mistwood's grounds whose edge wanders into the next. */
export const MISTWOOD_SOFT: readonly SmoothGround[] = [grass, flowers, tallGrass, path, mire];
