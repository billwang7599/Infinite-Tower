import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData.js";
import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import type { Rgb } from "../../regions/palette.js";

/**
 * A plant's shape, built in code from a few leaves, stems and petals. Beside the usual positions, normals and
 * triangles each vertex holds:
 * - `colors`: its paint, and in alpha how much of it is the land's: 0 shows the paint as it is (a petal), 1 shows the
 *   ground's own colour where the plant stands, times twice the paint (grass, so it never stands off its ground);
 * - `bends`: how far it stands off the middle of its blade (x, z), how far up the plant it is (0 foot to 1 tip), and
 *   how far the wind carries it (tiles at a full gust, for a plant drawn at its own size).
 */
export interface Form {
  positions: number[];
  normals: number[];
  colors: number[];
  bends: number[];
  indices: number[];
  /** Its tallest point and its furthest from the middle, at its own size. */
  height: number;
  reach: number;
}

export type P3 = readonly [number, number, number];
export type Rgba = readonly [number, number, number, number];

/** The vertex kind that carries `bends`; the shader reads an attribute of the same name. */
export const BEND_KIND = "plantBend";

export const emptyForm = (): Form => ({ positions: [], normals: [], colors: [], bends: [], indices: [], height: 0, reach: 0 });

export const paint = (c: Rgb, landShare = 0): Rgba => [c[0], c[1], c[2], landShare];

const norm = (v: P3): P3 => { const n = Math.hypot(...v) || 1; return [v[0] / n, v[1] / n, v[2] / n]; };

export function vertex(f: Form, at: P3, normal: P3, c: Rgba, off: readonly [number, number], up: number, flex: number): number {
  f.positions.push(...at);
  f.normals.push(...norm(normal));
  f.colors.push(...c);
  f.bends.push(off[0], off[1], up, flex);
  f.height = Math.max(f.height, at[1]);
  f.reach = Math.max(f.reach, Math.hypot(at[0], at[2]));
  return f.positions.length / 3 - 1;
}

const mix = (a: Rgba, b: Rgba, t: number): Rgba => [
  a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t,
];

export interface Blade {
  /** Its foot, the way it leans (radians), how far its tip hangs out, its height and its width at its widest. */
  x: number; z: number; way: number; lean: number; height: number; width: number;
  /** How far its flat side is turned from facing the way it leans. */
  twist?: number;
  segments: number;
  /** How much the tip droops back down, as a share of its height. */
  droop?: number;
  /** Where it's widest: 0 at the foot (grass), about 0.4 for a leaf. */
  widestAt?: number;
  root: Rgba;
  tip: Rgba;
  /** Its foot's height, and the whole plant's height (for a leaf that grows part way up). */
  fromY?: number;
  plantHeight?: number;
  /** How much of the light it takes from above rather than on its own face. */
  lift?: number;
}

/** A tapered, curved blade or leaf, leaning further the further up it goes. */
export function addBlade(f: Form, b: Blade): void {
  const { x, z, way, lean, height, width, segments, twist = 0, droop = 0, widestAt = 0, fromY = 0, lift = 1 } = b;
  const whole = b.plantHeight ?? height + fromY, lx = Math.cos(way), lz = Math.sin(way);
  const wx = Math.cos(way + Math.PI / 2 + twist), wz = Math.sin(way + Math.PI / 2 + twist);
  const first = f.positions.length / 3;
  for (let s = 0; s <= segments; s++) {
    const t = s / segments, out = lean * t * (0.35 + 0.65 * t), y = fromY + height * (t - droop * t * t * t);
    const share = t < widestAt ? 0.35 + 0.65 * Math.sin((t / widestAt) * Math.PI / 2)
      : 1 - ((t - widestAt) / (1 - widestAt)) ** 1.9;
    const half = s === segments ? 0 : (width / 2) * share, up = Math.min(1, Math.max(0, y / whole));
    // A blade's face is round about level where it hangs over, so light comes from above and from the way it leans.
    const normal: P3 = [lx * (0.3 + 0.25 * t) + (rnd(first) - 0.5) * 0.25, lift, lz * (0.3 + 0.25 * t) + (rnd(first + 7) - 0.5) * 0.25];
    for (const side of s === segments ? [0] : [-1, 1]) {
      vertex(f, [x + lx * out + wx * half * side, y, z + lz * out + wz * half * side], normal, mix(b.root, b.tip, t),
        [wx * half * side, wz * half * side], up, up * up * whole);
    }
  }
  for (let s = 0; s < segments; s++) {
    const a = first + s * 2;
    if (s === segments - 1) f.indices.push(a, a + 1, a + 2);
    else f.indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
}

const rnd = (n: number) => { const s = Math.sin(n * 127.1 + 3.7) * 43758.5453; return s - Math.floor(s); };

/** A flat fan round `at`, facing `axis`: a flower's heart, a cap's underside. `rise`: its middle stands this far out. */
export function addDisc(f: Form, at: P3, axis: P3, r: number, sides: number, c: Rgba, rim: Rgba, up: number, flex: number, rise = 0): void {
  const n = norm(axis), [u, v] = across(n);
  const mid = vertex(f, [at[0] + n[0] * rise, at[1] + n[1] * rise, at[2] + n[2] * rise], n, c, [0, 0], up, flex);
  for (let k = 0; k < sides; k++) {
    const a = (k / sides) * Math.PI * 2, cs = Math.cos(a) * r, sn = Math.sin(a) * r;
    const d: P3 = [u[0] * cs + v[0] * sn, u[1] * cs + v[1] * sn, u[2] * cs + v[2] * sn];
    vertex(f, [at[0] + d[0], at[1] + d[1], at[2] + d[2]], [n[0] + d[0] / r * 0.35, n[1] + d[1] / r * 0.35, n[2] + d[2] / r * 0.35], rim, [0, 0], up, flex);
  }
  for (let k = 0; k < sides; k++) f.indices.push(mid, mid + 1 + k, mid + 1 + ((k + 1) % sides));
}

/** Two ways across `n`, square to it and to each other. */
export function across(n: P3): [P3, P3] {
  const side = Math.abs(n[1]) > 0.9 ? [1, 0, 0] as const : [0, 1, 0] as const;
  const u = norm([side[1] * n[2] - side[2] * n[1], side[2] * n[0] - side[0] * n[2], side[0] * n[1] - side[1] * n[0]]);
  return [u, [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]]];
}

/**
 * A kite-shaped leaf or petal from `at` along `way`, folded a little along its middle: two triangles, or four with a
 * drawn middle (`fold`).
 */
export function addLeaf(f: Form, at: P3, way: P3, face: P3, length: number, width: number, root: Rgba, tip: Rgba, up: number, flex: number, fold = 0, widest = 0.55): void {
  const d = norm(way), n = norm(face);
  const s: P3 = norm([d[1] * n[2] - d[2] * n[1], d[2] * n[0] - d[0] * n[2], d[0] * n[1] - d[1] * n[0]]);
  const along = (t: number, side: number, lift: number): P3 => [0, 1, 2].map((i) =>
    at[i]! + d[i]! * length * t + s[i]! * side * width / 2 + n[i]! * lift * width) as unknown as P3;
  const mid = mix(root, tip, widest);
  const a = vertex(f, along(0, 0, 0), n, root, [0, 0], up, flex);
  const b = vertex(f, along(widest, 1, fold), [n[0] - s[0] * fold, n[1] - s[1] * fold, n[2] - s[2] * fold], mid, [0, 0], up, flex);
  const c = vertex(f, along(1, 0, 0), n, tip, [0, 0], up, flex);
  const e = vertex(f, along(widest, -1, fold), [n[0] + s[0] * fold, n[1] + s[1] * fold, n[2] + s[2] * fold], mid, [0, 0], up, flex);
  f.indices.push(a, b, c, a, c, e);
}

/** Puts the form on a mesh, its own vertex kind too. */
export function applyForm(mesh: Mesh, form: Form): void {
  const data = new VertexData();
  Object.assign(data, { positions: form.positions, normals: form.normals, colors: form.colors, indices: form.indices });
  data.applyToMesh(mesh, false);
  mesh.setVerticesData(BEND_KIND, form.bends, false, 4);
  mesh.hasVertexAlpha = false;
}
