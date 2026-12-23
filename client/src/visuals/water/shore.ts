/**
 * Soft banks: the ground by water sinks by how wet the tiles round it are, blurred over a tile, so a bank is a slope
 * whose waterline follows the tiles' edge on a straight run and rounds off at every corner, with no step.
 */

/** Half the blur's width, in tiles. */
const BLUR_TILES = 0.5;
/** The wetness over which the ground goes from dry land to the full bed. */
const SINK_FROM = 0.22;
const SINK_TO = 0.78;

/** The share of the square round (x, z) that lies on water tiles; `wet` takes a tile's south-west corner. */
export function wetness(wet: (tileX: number, tileZ: number) => boolean, x: number, z: number): number {
  const r = BLUR_TILES, x0 = x - r, x1 = x + r, z0 = z - r, z1 = z + r;
  let sum = 0;
  for (let i = Math.floor(x0); i < x1; i++) {
    const across = Math.min(x1, i + 1) - Math.max(x0, i);
    if (across <= 0) continue;
    for (let j = Math.floor(z0); j < z1; j++) {
      const along = Math.min(z1, j + 1) - Math.max(z0, j);
      if (along > 0 && wet(i, j)) sum += across * along;
    }
  }
  return sum / (4 * r * r);
}

/** 0 on dry land to 1 at the bed's full depth, eased at both ends. */
export function sink(w: number): number {
  const t = Math.min(1, Math.max(0, (w - SINK_FROM) / (SINK_TO - SINK_FROM)));
  return t * t * (3 - 2 * t);
}
