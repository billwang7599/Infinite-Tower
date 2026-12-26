import type { TileKind } from "@infinite-tower/shared";
import { patchAt } from "../../overworld/paint/field.js";
import { hash2, smoothstep } from "../../overworld/paint/noise.js";
import { mixRgb, RAMPS, scaleRgb, tone, type Ramp, type Rgb } from "../palette.js";
import { earthAt, grassAt, pebbles, SMOOTH_GROUNDS, wildTone, type SmoothGround } from "../smooth/grounds.js";

/** Dry gold grass over warm earth, leaf litter thick under the trees. */
const floorAt = (u: number, v: number, lift = 0): Rgb =>
  mixRgb(grassAt(u, v, lift, false), wildTone(RAMPS.autumn, lift - 0.3 + patchAt(u * 0.13 + 2.2, v * 0.13 + 5.1) * 0.9), 0.78);

/** A windfall's skin: most red, some still gold, some gone brown where they lie. */
const SKINS: readonly Ramp[] = [RAMPS.clothRed, RAMPS.clothRed, RAMPS.gold, RAMPS.wood];
/** Fallen apples lying in the grass, `chance` in every quarter tile: a shadow under each, its lit side up. */
export function windfalls(u: number, v: number, base: Rgb, chance: number): Rgb {
  const cell = 0.25, gx = Math.floor(u / cell), gy = Math.floor(v / cell);
  if (hash2(gx, gy, 211) > chance) return base;
  const cx = (gx + 0.4 + hash2(gx, gy, 212) * 0.2) * cell, cy = (gy + 0.4 + hash2(gx, gy, 213) * 0.2) * cell;
  const r = 0.058 + hash2(gx, gy, 214) * 0.028, d = Math.hypot(u - cx, v - cy);
  const shadow = (1 - smoothstep(r * 0.8, r * 1.5, Math.hypot(u - cx, v - cy - r * 0.4))) * 0.5;
  const skin = scaleRgb(tone(SKINS[Math.floor(hash2(gx, gy, 215) * SKINS.length)]!, 0.55 - ((v - cy) / r) * 0.6), 0.86);
  return mixRgb(mixRgb(base, wildTone(RAMPS.earth, -1), shadow), skin, 1 - smoothstep(r * 0.8, r, d));
}

const FALLEN = { underTrees: 0.2, drift: 0.34, about: 0.012 };
const WAYS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
/** Thick round a tree's foot and thinning out from it, with one here and there that rolled. */
const grass: SmoothGround = (u, v, at) => {
  // Off any map: the grass's own colour, asked for by the blades that grow on it (plants/lawn.ts).
  if (at.kindAt(at.tx, at.tz) === null) return floorAt(u, v);
  const near = at.kindAt(at.tx, at.tz) === "tree" || WAYS.some(([x, z]) => at.kindAt(at.tx + x, at.tz + z) === "tree");
  return windfalls(u, v, floorAt(u, v), near ? FALLEN.underTrees : FALLEN.about);
};
/** A drift of windfalls, where the ground dips and they roll together. */
const flowers: SmoothGround = (u, v) => windfalls(u, v, floorAt(u, v, 0.06), FALLEN.drift);

/** Under something left lying (landmarks.ts): the ground it was left on. */
const leftOn: SmoothGround = (u, v, at) =>
  WAYS.some(([x, z]) => at.kindAt(at.tx + x, at.tz + z) === "ruinFloor") ? SMOOTH_GROUNDS.ruinFloor(u, v, at) : floorAt(u, v);

const tallGrass: SmoothGround = (u, v) =>
  mixRgb(wildTone(RAMPS.autumn, -0.7 + patchAt(u * 0.3, v * 0.3) * 0.3), wildTone(RAMPS.earth, -0.5), 0.35);

const path: SmoothGround = (u, v) => pebbles(u, v, earthAt(u, v, 0.35), 0.07, RAMPS.wildStone, 121);

export const ORCHARD_GROUNDS: Record<TileKind, SmoothGround> = {
  ...SMOOTH_GROUNDS, grass, flowers, tallGrass, path, tree: grass, rock: grass, cart: leftOn,
};

/** Its grounds whose edge wanders into the next. */
export const ORCHARD_SOFT: readonly SmoothGround[] = [grass, flowers, tallGrass, path];
