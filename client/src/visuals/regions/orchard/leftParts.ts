import { SOLID_CELL as C } from "../../overworld/solids/atlas.js";
import { bake, beam, cone, drum, Geo, type V } from "../../overworld/solids/geo.js";

/** A coil of rope lying at (x, y, z). */
export function coil(g: Geo, x: number, y: number, z: number, r: number): void {
  for (const [k, w] of [[0, 1], [1, 0.92], [2, 0.8]] as const) drum(g, [x, y + 0.05 + k * 0.08, z], [0, 1, 0], r * w, 0.045, 10, C.rope, C.rope);
}

/** One apple, red all over: a small lump painted from the red middle of the target's picture. */
export function apple(g: Geo, x: number, y: number, z: number, r: number): void {
  const st: [number, number][] = [[0.48, 0.48], [0.52, 0.48], [0.52, 0.52], [0.48, 0.52]], w = r * 0.62;
  const at = (i: number, up: number, out: number): V => {
    const a = (i / 6) * Math.PI * 2;
    return [x + Math.cos(a) * out, y + up, z + Math.sin(a) * out];
  };
  g.normalAt = (p) => {
    const d: V = [p[0] - x, p[1] - y - r, p[2] - z], n = Math.hypot(...d) || 1;
    return [d[0] / n, d[1] / n, d[2] / n];
  };
  for (let i = 0; i < 6; i++) {
    const mid = ((i + 0.5) / 6) * Math.PI * 2, out: V = [Math.cos(mid), 0, Math.sin(mid)];
    for (const [lo, rLo, hi, rHi] of [[0, w, r, r], [r, r, r * 1.8, w]] as const) {
      g.poly([at(i, lo, rLo), at(i + 1, lo, rLo), at(i + 1, hi, rHi), at(i, hi, rHi)], st, C.target, out);
    }
  }
  g.normalAt = null;
  g.poly(Array.from({ length: 6 }, (_, i) => at(i, r * 1.8, w)), Array.from({ length: 6 }, (_, i): [number, number] => st[i % 4]!), C.target, [0, 1, 0]);
}

/** A picking basket, heaped with apples or empty. */
export function basket(rand: () => number, full = true): Geo {
  const g = new Geo();
  cone(g, 0, 0, 9, 0.24, 0, 0.33, 0.4, C.rope);
  drum(g, [0, 0.41, 0], [0, 1, 0], 0.36, 0.035, 10, C.woodDark, C.woodDark);
  if (full) {
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4 + rand(), d = i === 0 ? 0 : 0.13 + 0.09 * (i % 2);
      apple(g, Math.cos(a) * d, 0.42 + (i === 0 ? 0.08 : 0) + rand() * 0.02, Math.sin(a) * d, 0.075);
    }
  }
  return g;
}

/** A barrel, its middle at the origin's ground: standing, or lying along x. */
export function barrel(lying = false): Geo {
  const g = new Geo(), H = 0.95;
  if (lying) {
    for (const [x, r, half] of [[-0.34, 0.33, 0.14], [0, 0.39, 0.22], [0.34, 0.33, 0.14]] as const) drum(g, [x, 0.38, 0], [1, 0, 0], r, half, 12, C.wood, C.woodDark);
    for (const x of [-0.25, 0.25]) drum(g, [x, 0.38, 0], [1, 0, 0], 0.41, 0.035, 12, C.ironDark, C.ironDark);
    return g;
  }
  cone(g, 0, 0, 12, 0.33, 0, 0.41, H / 2, C.wood);
  cone(g, 0, 0, 12, 0.41, H / 2, 0.33, H, C.wood);
  drum(g, [0, H - 0.03, 0], [0, 1, 0], 0.3, 0.02, 12, C.woodDark, C.woodDark);
  for (const y of [0.2, H - 0.2]) drum(g, [0, y, 0], [0, 1, 0], 0.4, 0.035, 12, C.ironDark, C.ironDark);
  return g;
}

/** A spoked wooden wheel about the axis along z, its middle at (x, y, z). */
export function wheel(g: Geo, x: number, y: number, z: number, r: number, spokes = 8, half = 0.05): void {
  const sides = spokes * 2, at = (i: number, out = r): V => [x + Math.cos((i / sides) * Math.PI * 2) * out, y + Math.sin((i / sides) * Math.PI * 2) * out, z];
  for (let i = 0; i < sides; i++) beam(g, at(i), at(i + 1), half * 2, C.woodDark, false);
  for (let i = 0; i < sides; i += 2) beam(g, at(i, r * 0.12), at(i), half * 1.3, C.wood, false);
  drum(g, [x, y, z], [0, 0, 1], r * 0.18, half * 2.2, 8, C.woodDark, C.iron);
}

/** Puts `shape` into `g` turned and moved. */
export const put = (g: Geo, shape: Geo, x: number, z: number, yaw = 0, y = 0, scale = 1): void => bake(g, shape, { x, y, z, yaw, scale });
