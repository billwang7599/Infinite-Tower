/**
 * Under shallow water, land sunk into a bank takes on the bed's colour as it deepens, so where its paint meets the
 * bed's (a water tile's square edge) the two already match and no straight edge shows through the water. The tint
 * follows depth, so it runs along the rounded waterline, not the tiles.
 */

export type RGB = readonly [number, number, number];

/** Sunk this far (tiles below the ground beside it), land starts to take the bed's colour; fully by `TINT_TO`, about
 * how deep a water tile's own corner is sunk, so the land beside it has turned by then. The surface is at 0.12. */
export const TINT_FROM = 0.05;
export const TINT_TO = 0.15;

const smooth = (t: number) => t * t * (3 - 2 * t);

/** The multiplier on a point's own paint: 1 on dry land, `bed / paint` once sunk to `TINT_TO`. */
export function drownedTint(paint: RGB, bed: RGB, depth: number): RGB {
  const g = smooth(Math.min(1, Math.max(0, (depth - TINT_FROM) / (TINT_TO - TINT_FROM))));
  return [0, 1, 2].map((c) => 1 + g * (bed[c]! / Math.max(paint[c]!, 0.02) - 1)) as unknown as RGB;
}

/** Each tile's average paint, from the chunk's painted canvas (pixels per tile square, north row first). */
export function tilePaint(
  read: () => Uint8ClampedArray, widthPx: number, pxPerTile: number, chunk: { x: number; z: number; h: number },
): (tileX: number, tileZ: number) => RGB {
  const cache = new Map<string, RGB>();
  let pixels: Uint8ClampedArray | null = null; // read only if the chunk has water
  return (tx, tz) => {
    const key = `${tx},${tz}`;
    let rgb = cache.get(key);
    if (rgb) return rgb;
    pixels ??= read();
    let r = 0, g = 0, b = 0, n = 0;
    const x0 = (tx - chunk.x) * pxPerTile, y0 = (chunk.z + chunk.h - 1 - tz) * pxPerTile;
    for (let y = y0; y < y0 + pxPerTile; y++) {
      for (let x = x0; x < x0 + pxPerTile; x++) {
        if (x < 0 || y < 0 || x >= widthPx || (y * widthPx + x) * 4 >= pixels.length) continue;
        const i = (y * widthPx + x) * 4;
        r += pixels[i]!; g += pixels[i + 1]!; b += pixels[i + 2]!;
        n++;
      }
    }
    rgb = n ? [r / n / 255, g / n / 255, b / n / 255] : [1, 1, 1];
    cache.set(key, rgb);
    return rgb;
  };
}
