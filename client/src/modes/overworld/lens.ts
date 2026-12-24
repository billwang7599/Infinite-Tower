/**
 * How the overworld's camera sits for what the player asks (a tilt and a zoom), before anything in the way counts:
 * - It turns round the walker's head, higher the further out it is, so close up they fill the frame from the chest up
 *   and from far they stand a little under its middle.
 * - Tilted up toward the level and past it, its eye goes down behind them and comes in as it goes, so it is right behind
 *   them by the time it's down at the ground (coming in only once there would be a lurch); from then it stays put and
 *   only the view turns on up, so the walker sinks out of the frame and it's all sky.
 * - Tilted down it backs off a little, so what's round them stays in view from above.
 * Angles are over the ground, looking at the walker: 0 is level, π/2 straight down, below 0 looks up.
 */
import { clamp } from "@infinite-tower/shared";
import { CAMERA_DISTANCE } from "./facing.js";

const DEG = Math.PI / 180;

export const LENS = {
  /** The point it turns round, over the walker's feet, as near and as far as it zooms. */
  pivotTiles: { near: 1.15, far: 1.6 },
  /** Looking up it comes no nearer than this, and no lower over the ground. */
  nearTiles: 2.2,
  floorTiles: 0.3,
  inFromRad: 14 * DEG,
  inToRad: -26 * DEG,
  /** From straight above it is this many times as far out as the player's zoom. */
  overheadFactor: 1.3,
  overheadFromRad: 25 * DEG,
  overheadToRad: 85 * DEG,
  /** Top to bottom; wider looking up, where a narrow view of the sky feels shut in. */
  fovRad: 50 * DEG,
  skyFovRad: 62 * DEG,
  skyFromRad: 0,
  skyToRad: -45 * DEG,
} as const;

export interface Orbit {
  /** The eye's angle over the point it turns round, and how far from it. */
  pitchRad: number;
  distanceTiles: number;
  pivotTiles: number;
}

const smooth = (from: number, to: number, x: number) => {
  const t = clamp((x - from) / (to - from), 0, 1);
  return t * t * (3 - 2 * t);
};

export const pivotFor = (zoomTiles: number): number => {
  const { minTiles, maxTiles } = CAMERA_DISTANCE, { near, far } = LENS.pivotTiles;
  return near + (far - near) * smooth(Math.log(minTiles), Math.log(maxTiles), Math.log(zoomTiles));
};

export const fovFor = (viewRad: number): number =>
  LENS.fovRad + (LENS.skyFovRad - LENS.fovRad) * smooth(LENS.skyFromRad, LENS.skyToRad, viewRad);

export function orbitFor(viewRad: number, zoomTiles: number): Orbit {
  const pivotTiles = pivotFor(zoomTiles);
  const wanted = zoomTiles * (1 + (LENS.overheadFactor - 1) * smooth(LENS.overheadFromRad, LENS.overheadToRad, viewRad));
  const near = Math.min(LENS.nearTiles, wanted), inShare = smooth(LENS.inFromRad, LENS.inToRad, viewRad);
  const drop = pivotTiles - LENS.floorTiles, toFloor = viewRad < 0 ? drop / Math.sin(-viewRad) : Infinity;
  const distanceTiles = Math.max(near, Math.min(wanted * (near / wanted) ** inShare, toFloor));
  return { pitchRad: Math.max(viewRad, -Math.asin(Math.min(1, drop / distanceTiles))), distanceTiles, pivotTiles };
}
