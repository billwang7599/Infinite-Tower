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

const ease = (t: number) => t * t * (3 - 2 * t);
const wrap = (i: number, n: number) => ((i % n) + n) % n;

/** Fractal value noise over a `size`² grid that tiles; `cells` across for the first octave. 0..1, stretched to fill. */
export function tilingNoise2d(size: number, cells: number, octaves: number, seed: number): Uint8Array {
  const rand = seeded(seed), out = new Float32Array(size * size);
  let amp = 1;
  for (let o = 0, n = cells; o < octaves; o++, n *= 2, amp *= 0.5) {
    const lattice = Float32Array.from({ length: n * n }, rand);
    for (let y = 0; y < size; y++) {
      const fy = (y / size) * n, y0 = Math.floor(fy), ty = ease(fy - y0);
      for (let x = 0; x < size; x++) {
        const fx = (x / size) * n, x0 = Math.floor(fx), tx = ease(fx - x0);
        const at = (i: number, j: number) => lattice[wrap(j, n) * n + wrap(i, n)]!;
        const top = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * tx;
        const bottom = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * tx;
        out[y * size + x]! += amp * (top + (bottom - top) * ty);
      }
    }
  }
  return stretch(out);
}

/** Billowy fractal value noise in a `size`³ block that tiles every way: puffs for a cloud's edges to be eaten by. */
export function tilingNoise3d(size: number, cells: number, octaves: number, seed: number): Uint8Array {
  const rand = seeded(seed), out = new Float32Array(size * size * size);
  let amp = 1;
  for (let o = 0, n = cells; o < octaves; o++, n *= 2, amp *= 0.5) {
    const lattice = Float32Array.from({ length: n * n * n }, rand);
    const at = (i: number, j: number, k: number) => lattice[(wrap(k, n) * n + wrap(j, n)) * n + wrap(i, n)]!;
    for (let z = 0; z < size; z++) {
      const fz = (z / size) * n, z0 = Math.floor(fz), tz = ease(fz - z0);
      for (let y = 0; y < size; y++) {
        const fy = (y / size) * n, y0 = Math.floor(fy), ty = ease(fy - y0);
        for (let x = 0; x < size; x++) {
          const fx = (x / size) * n, x0 = Math.floor(fx), tx = ease(fx - x0);
          const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
          const plane = (k: number) => lerp(lerp(at(x0, y0, k), at(x0 + 1, y0, k), tx),
            lerp(at(x0, y0 + 1, k), at(x0 + 1, y0 + 1, k), tx), ty);
          const v = lerp(plane(z0), plane(z0 + 1), tz);
          out[(z * size + y) * size + x]! += amp * (1 - Math.abs(2 * v - 1));
        }
      }
    }
  }
  return stretch(out);
}

function stretch(v: Float32Array): Uint8Array {
  let lo = Infinity, hi = -Infinity;
  for (const x of v) {
    lo = Math.min(lo, x);
    hi = Math.max(hi, x);
  }
  return Uint8Array.from(v, (x) => Math.round(((x - lo) / Math.max(hi - lo, 1e-9)) * 255));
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
