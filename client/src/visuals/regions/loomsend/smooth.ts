import type { TileKind } from "@infinite-tower/shared";
import { patchAt } from "../../overworld/paint/field.js";
import { smoothstep } from "../../overworld/paint/noise.js";
import { mixRgb, RAMPS, scaleRgb, tone, type Rgb } from "../palette.js";
import { grassAt, laidTone, pebbles, SMOOTH_GROUNDS, wildTone, type SmoothGround } from "../smooth/grounds.js";
import { printAt } from "./prints.js";
import { slabAt } from "./slab.js";

/** Silver turf, a breath of green left in it, under ways of white dust. */
const silver = (t: number): Rgb => scaleRgb(mixRgb(tone(RAMPS.castleStone, t), tone(RAMPS.pine, t), 0.24), 0.86);

const turfAt = (u: number, v: number, lift = 0): Rgb =>
  mixRgb(silver(0.55 + lift + patchAt(u * 0.1 + 3.3, v * 0.1 + 7.4) * 0.6), grassAt(u, v, lift + 0.5, false), 0.1);

const grass: SmoothGround = (u, v) => turfAt(u, v);
const flowers: SmoothGround = (u, v) => turfAt(u, v, 0.08);
const tallGrass: SmoothGround = (u, v) => silver(-0.5 + patchAt(u * 0.3, v * 0.3) * 0.3);

const dustAt = (u: number, v: number): Rgb =>
  mixRgb(laidTone(RAMPS.paleStone, 0.9 + patchAt(u * 0.2, v * 0.2) * 0.4), laidTone(RAMPS.castleStone, 1.1), 0.45);

const HOLE = { rTiles: 0.36, rimTiles: 0.12 };
/** A hole dug for a tree and left: dark earth, its spoil raked round it in a ring. */
function holeAt(u: number, v: number): Rgb {
  const r = Math.hypot(u - Math.floor(u) - 0.5, v - Math.floor(v) - 0.5), turf = turfAt(u, v);
  const spoil = mixRgb(dustAt(u, v), wildTone(RAMPS.wildStone, 0.4), 0.5), earth = wildTone(RAMPS.wildStone, -1.1 + r);
  const rim = 1 - smoothstep(HOLE.rTiles + HOLE.rimTiles * 0.4, HOLE.rTiles + HOLE.rimTiles, r);
  return mixRgb(mixRgb(turf, spoil, rim), earth, 1 - smoothstep(HOLE.rTiles - 0.06, HOLE.rTiles, r));
}

const NEXT = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

const path: SmoothGround = (u, v, at) => {
  // A path tile on its own is where a tree was to stand.
  if (!NEXT.some(([dx, dz]) => at.kindAt(at.tx + dx, at.tz + dz) === "path")) return holeAt(u, v);
  const dust = pebbles(u, v, dustAt(u, v), 0.03, RAMPS.wildStone, 121);
  return mixRgb(dust, wildTone(RAMPS.wildStone, -0.4), printAt(u, -v) * 0.75);
};

const ruinFloor: SmoothGround = (u, v) => slabAt(u, v);

export const LOOMSEND_GROUNDS: Record<TileKind, SmoothGround> = {
  ...SMOOTH_GROUNDS, grass, flowers, tallGrass, path, ruinFloor, tree: grass, rock: grass, ruinWall: grass,
};

/** Its grounds whose edge wanders into the next: not its ways, which run as straight as a ruled line. */
export const LOOMSEND_SOFT: readonly SmoothGround[] = [grass, flowers, tallGrass];
