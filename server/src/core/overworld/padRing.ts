/**
 * A summoning pad is a sanctuary: monsters don't walk into a ring round it, and a player standing in that ring
 * isn't hunted, so a player who wakes or logs in on their pad is never set on before they step off.
 */
import { distXZ, type Vec2, type World } from "@infinite-tower/shared";
import { OverworldPos, SummoningPad } from "./components.js";

/** Tiles from a pad's middle: a 4 x 4 pad reaches about 2.8, so the ring keeps monsters a tile or so off its edge. */
export const PAD_RING = 4;

export const padsIn = (world: World): Vec2[] => [...world.query(SummoningPad, OverworldPos)].map(([, , pos]) => pos);

/** The distance to the nearest pad, or Infinity without one. */
export function padDist(pads: readonly Vec2[], at: Vec2): number {
  let nearest = Infinity;
  for (const pad of pads) nearest = Math.min(nearest, distXZ(pad, at));
  return nearest;
}

export function nearestPad(pads: readonly Vec2[], at: Vec2): Vec2 | null {
  let nearest: Vec2 | null = null;
  for (const pad of pads) if (!nearest || distXZ(pad, at) < distXZ(nearest, at)) nearest = pad;
  return nearest;
}

export const inPadRing = (pads: readonly Vec2[], at: Vec2): boolean => padDist(pads, at) < PAD_RING;
