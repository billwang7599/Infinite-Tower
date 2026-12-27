import {
  clearTiles, distToRect, inRect, regionAt, tileAt, TILE_M, TILES, type ArenaDef, type Rect, type TileKind, type Vec2, type WorldMap,
} from "@infinite-tower/shared";
import type { WorldDef } from "./world.js";

export const ARENA_RADIUS_M = 16;
/** The ring lies this far from where the fight began at most (a side), so that spot is always in it... */
export const MOST_SHIFT_TILES = 7;
/** ...but further when that's what it takes to leave a landmark standing. */
export const LANDMARK_SHIFT_TILES = 18;
/** What's solid in the ring isn't shown there: how sorely each is missed. A building most, woods and rocks least. */
const MISSED: Partial<Record<TileKind, number>> = { tree: 1, rock: 1, fence: 1, lamp: 1, water: 2, cutStone: 3, statue: 15 };
const BUILT_MISSED = 4, NOTHING_MISSED = 6;
/** × each tile the ring moves: it stays where the fight began unless there's something to save. */
const MOVED = 6;
/** × each radian the fight looks another way than the player did, to have the landmark in view. */
const TURNED = 20;
const LANDMARK_UNSEEN = 200;
/** A landmark is turned to when the fight began this near it (tiles), until it's at most this far off straight ahead. */
const LANDMARK_NEAR_TILES = 14, AHEAD_RAD = 0.4;
/** What hides the landmark behind it. */
const HIDES: ReadonlySet<TileKind> = new Set<TileKind>(["castleWall", "house", "cutStone", "ruinWall", "tree"]);

/**
 * The arena for a fight begun at `at` by someone looking `turns` quarter turns right from north: the land right there, or
 * a little aside, where one can walk to, where fewer walls and trees stand, facing the same way. By a landmark it's just outside it, turned as little as shows it. The same spot gives the same one.
 */
export function fightArena({ layout, regions }: Pick<WorldDef, "layout" | "regions">, at: Vec2, turns: number): ArenaDef {
  const home = regionAt(layout, at.x, at.z), landmarks = regions.find((r) => r.id === home.id)?.landmarks ?? [];
  const start = { x: Math.floor(at.x) + 0.5, z: Math.floor(at.z) + 0.5 }, look = turns * (Math.PI / 2);
  const near = landmarks.filter((l) => !l.aside && distToRect(l, at.x, at.z) < LANDMARK_NEAR_TILES);
  const cost = ringCost(layout, start), clear = clearTiles(ARENA_RADIUS_M);
  const search = (most: number): Best | null => {
    let best: Best | null = null;
    for (const { x: dx, z: dz } of walkable(layout, start, most)) {
      const spot = { x: start.x + dx, z: start.z + dz }, moved = MOVED * Math.hypot(dx, dz), least: number = best?.cost ?? Infinity;
      if (moved >= least || landmarks.some((l) => distToRect(l, spot.x, spot.z) < clear)) continue;
      if (regionAt(layout, spot.x, spot.z).id !== home.id) continue;
      const { turnRad, off, seen } = facing(layout, spot, look, near), rest = moved + TURNED * off + (seen ? 0 : LANDMARK_UNSEEN);
      const all = cost(dx, dz, least - rest) + rest;
      if (all < least) best = { cost: all, spot, turnRad };
    }
    return best;
  };
  const { spot, turnRad } = search(MOST_SHIFT_TILES) ?? search(LANDMARK_SHIFT_TILES) ?? { spot: start, turnRad: look };
  return { radius: ARENA_RADIUS_M, theme: home.theme, place: { ...spot, turnRad } };
}

interface Best { cost: number; spot: Vec2; turnRad: number }

/** The way to look from `spot`: `look`, or turned as little as has the nearest landmark nearly ahead. */
function facing(map: WorldMap, spot: Vec2, look: number, near: readonly Rect[]): { turnRad: number; off: number; seen: boolean } {
  const to = [...near].sort((a, b) => distToRect(a, spot.x, spot.z) - distToRect(b, spot.x, spot.z))[0];
  if (!to) return { turnRad: look, off: 0, seen: true };
  const mid = { x: to.x + to.w / 2, z: to.z + to.h / 2 }, off = wrapped(Math.atan2(mid.x - spot.x, mid.z - spot.z) - look);
  const turn = Math.sign(off) * Math.max(0, Math.abs(off) - AHEAD_RAD);
  return { turnRad: look + turn, off: Math.abs(turn), seen: sees(map, spot, mid, to) };
}

const wrapped = (rad: number): number => Math.atan2(Math.sin(rad), Math.cos(rad));

function sees(map: WorldMap, from: Vec2, to: Vec2, landmark: Rect): boolean {
  const far = Math.hypot(to.x - from.x, to.z - from.z);
  for (let d = clearTiles(ARENA_RADIUS_M); d < far; d += 0.5) {
    const x = from.x + ((to.x - from.x) * d) / far, z = from.z + ((to.z - from.z) * d) / far;
    if (inRect(landmark, x, z)) return true;
    const kind = tileAt(map, x, z);
    if (!kind || HIDES.has(kind)) return false;
  }
  return true;
}

/** What the ring loses `dx, dz` tiles from `start`: summed no further than `enough`. */
function ringCost(map: WorldMap, start: Vec2): (dx: number, dz: number, enough: number) => number {
  const r = ARENA_RADIUS_M / TILE_M, missed = new Map<number, number>(), wide = 1024;
  const at = (i: number, k: number): number => {
    const key = (i + wide / 2) * wide + k + wide / 2, known = missed.get(key);
    if (known !== undefined) return known;
    const kind = tileAt(map, start.x + i, start.z + k);
    const cost = kind === null ? NOTHING_MISSED : TILES[kind].solid ? MISSED[kind] ?? BUILT_MISSED : 0;
    missed.set(key, cost);
    return cost;
  };
  return (dx, dz, enough) => {
    let cost = 0;
    for (let i = -r; i <= r && cost < enough; i++) for (let k = -r; k <= r; k++) if (i * i + k * k <= r * r) cost += at(dx + i, dz + k);
    return cost;
  };
}

/** The tiles one can walk to from `start` without going further off than `most`, as offsets, nearest first. */
function walkable(map: WorldMap, start: Vec2, most: number): Vec2[] {
  const found: Vec2[] = [{ x: 0, z: 0 }], seen = new Set(["0,0"]);
  for (const { x, z } of found) {
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const next = { x: x + dx, z: z + dz }, key = `${next.x},${next.z}`, kind = tileAt(map, start.x + next.x, start.z + next.z);
      if (seen.has(key) || Math.hypot(next.x, next.z) > most || !kind || TILES[kind].solid) continue;
      seen.add(key);
      found.push(next);
    }
  }
  return found;
}
