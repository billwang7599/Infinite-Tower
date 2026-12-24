/**
 * The clouds' noise, made once on the CPU as small tiling textures: the GPU looks noise up instead of hashing it,
 * which is what keeps a raymarch through it cheap. The cover map's numbers are also read on the CPU (coverAt), so a
 * sprite under a cloud's shadow darkens with the ground beneath it.
 */

/** A seeded generator, so every player sees the same sky. */
function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const smoother = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const wrap = (i: number, n: number) => ((i % n) + n) % n;

/**
 * Fractal gradient noise over a `size`² grid that tiles; `cells` across for the first octave. 0..1, stretched to fill.
 * Gradients, not values: value noise lies along its own lattice, and clouds cut from it had straight, square edges.
 */
export function tilingNoise2d(size: number, cells: number, octaves: number, seed: number): Uint8Array {
  const rand = seeded(seed), out = new Float32Array(size * size);
  let amp = 1;
  for (let o = 0, n = cells; o < octaves; o++, n *= 2, amp *= 0.5) {
    const gx = new Float32Array(n * n), gy = new Float32Array(n * n);
    for (let i = 0; i < n * n; i++) {
      const a = rand() * Math.PI * 2;
      gx[i] = Math.cos(a);
      gy[i] = Math.sin(a);
    }
    const corner = (i: number, j: number, dx: number, dy: number) => {
      const k = wrap(j, n) * n + wrap(i, n);
      return gx[k]! * dx + gy[k]! * dy;
    };
    for (let y = 0; y < size; y++) {
      const fy = (y / size) * n, y0 = Math.floor(fy), dy = fy - y0, ty = smoother(dy);
      for (let x = 0; x < size; x++) {
        const fx = (x / size) * n, x0 = Math.floor(fx), dx = fx - x0, tx = smoother(dx);
        const top = lerp(corner(x0, y0, dx, dy), corner(x0 + 1, y0, dx - 1, dy), tx);
        const bottom = lerp(corner(x0, y0 + 1, dx, dy - 1), corner(x0 + 1, y0 + 1, dx - 1, dy - 1), tx);
        out[y * size + x]! += amp * lerp(top, bottom, ty);
      }
    }
  }
  return stretch(out);
}

/** Billowy fractal gradient noise in a `size`³ block that tiles every way: puffs for a cloud's edges to be eaten by. */
export function tilingNoise3d(size: number, cells: number, octaves: number, seed: number): Uint8Array {
  const rand = seeded(seed), out = new Float32Array(size * size * size);
  let amp = 1;
  for (let o = 0, n = cells; o < octaves; o++, n *= 2, amp *= 0.5) {
    const grad = new Float32Array(n * n * n * 3);
    for (let i = 0; i < grad.length; i += 3) {
      const up = rand() * 2 - 1, a = rand() * Math.PI * 2, flat = Math.sqrt(1 - up * up);
      grad[i] = flat * Math.cos(a);
      grad[i + 1] = up;
      grad[i + 2] = flat * Math.sin(a);
    }
    const corner = (i: number, j: number, k: number, dx: number, dy: number, dz: number) => {
      const at = ((wrap(k, n) * n + wrap(j, n)) * n + wrap(i, n)) * 3;
      return grad[at]! * dx + grad[at + 1]! * dy + grad[at + 2]! * dz;
    };
    for (let z = 0; z < size; z++) {
      const fz = (z / size) * n, z0 = Math.floor(fz), dz = fz - z0;
      for (let y = 0; y < size; y++) {
        const fy = (y / size) * n, y0 = Math.floor(fy), dy = fy - y0, ty = smoother(dy);
        for (let x = 0; x < size; x++) {
          const fx = (x / size) * n, x0 = Math.floor(fx), dx = fx - x0, tx = smoother(dx);
          const plane = (k: number) => lerp(
            lerp(corner(x0, y0, z0 + k, dx, dy, dz - k), corner(x0 + 1, y0, z0 + k, dx - 1, dy, dz - k), tx),
            lerp(corner(x0, y0 + 1, z0 + k, dx, dy - 1, dz - k), corner(x0 + 1, y0 + 1, z0 + k, dx - 1, dy - 1, dz - k), tx), ty);
          out[(z * size + y) * size + x]! += amp * (0.7 - Math.abs(lerp(plane(0), plane(1), smoother(dz))));
        }
      }
    }
  }
  return stretch(out);
}

/** The share of the noise's range cut at either end. */
const TRIM = 0.14;

function stretch(v: Float32Array): Uint8Array {
  let lo = Infinity, hi = -Infinity;
  for (const x of v) {
    lo = Math.min(lo, x);
    hi = Math.max(hi, x);
  }
  // Past a rare few peaks and hollows, or they'd leave everything else in the middle: no solid cloud, no open sky.
  const trim = (hi - lo) * TRIM;
  lo += trim;
  hi -= trim;
  return Uint8Array.from(v, (x) => Math.round(Math.min(1, Math.max(0, (x - lo) / Math.max(hi - lo, 1e-9))) * 255));
}

/** Bilinear, tiling, as the GPU samples it: `u`, `v` in whole tiles. */
export function sampleTiling(map: Uint8Array, size: number, u: number, v: number): number {
  const fx = (u - Math.floor(u)) * size - 0.5, fy = (v - Math.floor(v)) * size - 0.5;
  const x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
  const at = (i: number, j: number) => map[wrap(j, size) * size + wrap(i, size)]! / 255;
  const top = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * tx;
  const bottom = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * tx;
  return top + (bottom - top) * ty;
}
