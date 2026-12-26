/**
 * Some townspeople's shoulders, cloaks or hair run off the side of their picture. Standing free, that would show as a
 * straight cut, so the picture is finished as an artist would: the corner is rounded off like a shoulder, and the new
 * edge gets the dark outline the rest of the figure has.
 */

/** RGBA, as a canvas gives it. */
export interface Pixels {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

/** A shorter cut only looks like the tip of something. */
const SHORTEST = 8;
/** How far in from the side the rounding starts, and how far down it reaches there. */
const ACROSS = 16, DOWN = 30;
/** Of a cut's own height, the most the rounding takes. */
const MOST_SHARE = 0.75;
/** A bigger step than this, going inwards, is something else standing behind the shoulder: hair, an axe. */
const STEP = 9;
const INK = [22, 18, 38] as const;

/** Changes `pixels` in place. */
export function roundCuts(pixels: Pixels): void {
  const { width, height, data } = pixels;
  const solid = (x: number, y: number) => x >= 0 && x < width && y >= 0 && y < height && data[(y * width + x) * 4 + 3]! > 0;
  for (const [edge, inward] of [[0, 1], [width - 1, -1]] as const) {
    for (const [top, bottom] of runs((y) => solid(edge, y), height)) {
      const cut = bottom - top + 1;
      if (cut < SHORTEST) continue;
      const open = bottom < height - 1;
      const down = Math.min(DOWN, cut * (open ? MOST_SHARE / 2 : MOST_SHARE));
      const across = Math.min(ACROSS, Math.ceil(down));
      const ends: [top: number, bottom: number][] = [];
      for (let i = 0, a = top, b = bottom; i < across; i++) {
        const x = edge + i * inward;
        a = follow(a, -1, (y) => solid(x, y));
        b = open ? follow(b, 1, (y) => solid(x, y)) : b;
        const drop = Math.round(down * (1 - Math.sqrt(1 - ((across - i) / (across + 1)) ** 2)));
        ends.push([a + drop, open ? b - drop : b]);
        for (let y = a; y < a + drop; y++) data[(y * width + x) * 4 + 3] = 0;
        if (open) for (let y = b; y > b - drop; y--) data[(y * width + x) * 4 + 3] = 0;
      }
      ends.forEach(([a, b], i) => {
        const x = edge + i * inward;
        for (let y = a; y <= b; y++) {
          if (solid(x, y) && (i === 0 || y === a || (open && y === b) || !solid(x - inward, y))) data.set(INK, (y * width + x) * 4);
        }
      });
    }
  }
}

/** The stretches where `on` holds, both ends included. */
function runs(on: (y: number) => boolean, height: number): [from: number, to: number][] {
  const found: [number, number][] = [];
  for (let y = 0; y < height; y++) {
    if (!on(y)) continue;
    const last = found.at(-1);
    if (last?.[1] === y - 1) last[1] = y;
    else found.push([y, y]);
  }
  return found;
}

/** The figure's end in the next column in, near its end in the last one. */
function follow(from: number, out: 1 | -1, on: (y: number) => boolean): number {
  for (let step = STEP; step > -STEP; step--) if (on(from + step * out) && !on(from + (step + 1) * out)) return from + step * out;
  return from;
}
