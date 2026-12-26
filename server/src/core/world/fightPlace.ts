import {
  regionAt, tileAt, TILE_M, TILES, type ArenaDef, type TileKind, type Vec2, type WorldMap,
} from "@infinite-tower/shared";

export const ARENA_RADIUS_M = 16;
/** The ring lies this far from where the fight began at most (a side), so that spot is always in it. */
export const MOST_SHIFT_TILES = 7;
/** What's solid in the ring isn't shown there: how sorely each is missed. A building most, woods and rocks least. */
const MISSED: Partial<Record<TileKind, number>> = { tree: 1, rock: 1, fence: 1, lamp: 1, water: 2, cutStone: 3 };
const BUILT_MISSED = 4, NOTHING_MISSED = 6;
/** × each tile the ring moves: it stays where the fight began unless there's something to save. */
const MOVED = 3;

/**
 * The arena for a fight begun at `at` by someone looking `turns` quarter turns right from north: the land right there, or
 * a little aside where fewer walls and trees stand, facing the same way. The same spot gives the same one.
 */
export function fightArena(map: WorldMap, at: Vec2, turns: number): ArenaDef {
  const r = ARENA_RADIUS_M / TILE_M, reach = Math.ceil(r) + MOST_SHIFT_TILES, side = 2 * reach + 1;
  const x0 = Math.floor(at.x) - reach, z0 = Math.floor(at.z) - reach, missed = new Uint8Array(side * side);
  for (let i = 0; i < side; i++) {
    for (let k = 0; k < side; k++) {
      const kind = tileAt(map, x0 + i + 0.5, z0 + k + 0.5);
      missed[i * side + k] = kind === null ? NOTHING_MISSED : TILES[kind].solid ? MISSED[kind] ?? BUILT_MISSED : 0;
    }
  }
  let best = { x: 0, z: 0 }, least = Infinity;
  for (let dx = -MOST_SHIFT_TILES; dx <= MOST_SHIFT_TILES; dx++) {
    for (let dz = -MOST_SHIFT_TILES; dz <= MOST_SHIFT_TILES; dz++) {
      let cost = MOVED * Math.hypot(dx, dz);
      if (Math.hypot(dx, dz) > MOST_SHIFT_TILES) continue;
      for (let i = -r; i <= r && cost < least; i++) {
        for (let k = -r; k <= r; k++) if (i * i + k * k <= r * r) cost += missed[(reach + dx + i) * side + reach + dz + k]!;
      }
      if (cost < least) { least = cost; best = { x: dx, z: dz }; }
    }
  }
  return {
    radius: ARENA_RADIUS_M, theme: regionAt(map, at.x, at.z).theme,
    place: { x: Math.floor(at.x) + 0.5 + best.x, z: Math.floor(at.z) + 0.5 + best.z, turnRad: turns * (Math.PI / 2) },
  };
}
