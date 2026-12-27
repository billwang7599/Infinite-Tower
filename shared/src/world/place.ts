import type { Vec2 } from "../core/math.js";

/** Where on the world's map a fight is held: the arena is that very land. The server picks it, once a fight. */
export interface FightPlace extends Vec2 {
  /** The way on the map that lies ahead (+z) in the arena, radians right from north. */
  turnRad: number;
}

/** A tile of the map is this long in a fight: the size its trees and rocks are modelled at. */
export const TILE_M = 2;

/** A spot of the map (tiles) in the arena (metres from its middle). */
export function inArena({ x, z, turnRad }: FightPlace, at: Vec2): Vec2 {
  const dx = (at.x - x) * TILE_M, dz = (at.z - z) * TILE_M, c = Math.cos(turnRad), s = Math.sin(turnRad);
  return { x: dx * c - dz * s, z: dx * s + dz * c };
}

/** `inArena`, back. */
export function onMap({ x, z, turnRad }: FightPlace, at: Vec2): Vec2 {
  const c = Math.cos(turnRad), s = Math.sin(turnRad);
  return { x: x + (at.x * c + at.z * s) / TILE_M, z: z + (at.z * c - at.x * s) / TILE_M };
}
