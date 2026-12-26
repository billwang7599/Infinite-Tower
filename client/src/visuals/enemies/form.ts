import { Matrix, Quaternion } from "@babylonjs/core/Maths/math.vector.js";
import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { Vec3 } from "@infinite-tower/shared";
import { ringMesh, ringSurface } from "../toon/rings.js";

/**
 * Smooth shapes for the fighters: tapered limbs and curved horns, tails and tusks swept along a path, with round
 * ends and normals smooth all round, so the cel bands run clean over them.
 */

/** A point on a swept shape's path: its radius, and how much wider (`wide`) or flatter (`flat`) its section is. */
export interface Knot { at: Vec3; r: number; wide?: number; flat?: number }

export interface SweepOptions {
  sides?: number;
  /** Rounds the path through its knots (Catmull-Rom) with this many points per span; 1 keeps it as given. */
  smooth?: number;
  /** Which way a section's width lies (perpendicular to the path); default x. */
  side?: Vec3;
  /** Close each end with a dome of its own radius rather than a flat cap. */
  domes?: readonly [boolean, boolean];
}

const sub = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const add = (a: Vec3, b: Vec3, k = 1): Vec3 => ({ x: a.x + b.x * k, y: a.y + b.y * k, z: a.z + b.z * k });
const dot = (a: Vec3, b: Vec3) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a: Vec3, b: Vec3): Vec3 => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
const len = (a: Vec3) => Math.hypot(a.x, a.y, a.z);
const unit = (a: Vec3): Vec3 => { const l = len(a) || 1; return { x: a.x / l, y: a.y / l, z: a.z / l }; };

function catmull(p0: Vec3, p1: Vec3, p2: Vec3, p3: Vec3, t: number): Vec3 {
  const t2 = t * t, t3 = t2 * t;
  const f = (a: number, b: number, c: number, d: number) =>
    0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
  return { x: f(p0.x, p1.x, p2.x, p3.x), y: f(p0.y, p1.y, p2.y, p3.y), z: f(p0.z, p1.z, p2.z, p3.z) };
}

function smoothed(knots: readonly Knot[], per: number): Knot[] {
  if (per <= 1 || knots.length < 3) return [...knots];
  const out: Knot[] = [];
  for (let i = 0; i + 1 < knots.length; i++) {
    const a = knots[Math.max(0, i - 1)]!, b = knots[i]!, c = knots[i + 1]!, d = knots[Math.min(knots.length - 1, i + 2)]!;
    for (let s = 0; s < per; s++) {
      const t = s / per, e = t * t * (3 - 2 * t);
      const mix = (p: number | undefined, q: number | undefined, dflt: number) => (p ?? dflt) + ((q ?? dflt) - (p ?? dflt)) * e;
      out.push({ at: catmull(a.at, b.at, c.at, d.at, t), r: mix(b.r, c.r, 0), wide: mix(b.wide, c.wide, 1),
        flat: mix(b.flat, c.flat, 1) });
    }
  }
  out.push(knots.at(-1)!);
  return out;
}

const DOME_STEPS = [1, 0.95, 0.85, 0.7, 0.5, 0.26] as const;

function withDomes(knots: Knot[], domes: readonly [boolean, boolean]): Knot[] {
  const out = [...knots];
  const cap = (end: Knot, next: Knot): Knot[] => {
    const away = unit(sub(end.at, next.at));
    return DOME_STEPS.map((up) => {
      const out = Math.sqrt(1 - up * up);
      return { ...end, at: add(end.at, away, end.r * up), r: end.r * out };
    });
  };
  if (domes[0] && knots[0]!.r > 0) out.unshift(...cap(knots[0]!, knots[1]!));
  if (domes[1] && knots.at(-1)!.r > 0) out.push(...cap(knots.at(-1)!, knots.at(-2)!).reverse());
  return out;
}

/** The rings of a shape swept along its knots, start to end. */
export function sweepRings(knots: readonly Knot[], o: SweepOptions = {}): number[][] {
  const sides = o.sides ?? 14, path = withDomes(smoothed(knots, o.smooth ?? 1), o.domes ?? [false, false]);
  let side = unit(o.side ?? { x: 1, y: 0, z: 0 });
  return path.map((k, i) => {
    const prev = path[Math.max(0, i - 1)]!.at, next = path[Math.min(path.length - 1, i + 1)]!.at;
    let tangent = sub(next, prev);
    if (len(tangent) < 1e-9) tangent = sub(path.at(-1)!.at, path[0]!.at);
    tangent = unit(tangent);
    // Carried along the path (parallel transport), so the section never twists.
    side = sub(side, { x: tangent.x * dot(side, tangent), y: tangent.y * dot(side, tangent), z: tangent.z * dot(side, tangent) });
    if (len(side) < 1e-6) side = unit(cross(tangent, Math.abs(tangent.y) < 0.9 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 }));
    side = unit(side);
    const up = unit(cross(side, tangent)), ring: number[] = [];
    for (let s = 0; s < sides; s++) {
      const a = (2 * Math.PI * s) / sides;
      const p = add(add(k.at, side, Math.sin(a) * k.r * (k.wide ?? 1)), up, Math.cos(a) * k.r * (k.flat ?? 1));
      ring.push(p.x, p.y, p.z);
    }
    return ring;
  });
}

export function sweep(scene: Scene, name: string, knots: readonly Knot[], o: SweepOptions = {}): Mesh {
  return ringMesh(scene, name, ringSurface(sweepRings(knots, o), o.sides ?? 14));
}

/**
 * A limb from `from` to `to`, `rFrom` to `rTo` thick (radii), round at both ends; `belly` swells it at `bellyAt` (0 at
 * `from`) by that share of the radius there, as a muscle does.
 */
export function tube(
  scene: Scene, name: string, from: Vec3, to: Vec3, rFrom: number, rTo: number,
  o: { belly?: number; bellyAt?: number; sides?: number; flat?: number; side?: Vec3 } = {},
): Mesh {
  const at = o.bellyAt ?? 0.4, swell = o.belly ?? 0, steps = 6, knots: Knot[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, r = rFrom + (rTo - rFrom) * t;
    const bump = swell * Math.exp(-(((t - at) / 0.28) ** 2));
    knots.push({ at: add(from, sub(to, from), t), r: r * (1 + bump), flat: o.flat });
  }
  return sweep(scene, name, knots, { sides: o.sides ?? 16, domes: [true, true], side: o.side });
}

/**
 * A tube centred on the origin along +y, `lengthM` long dome tip to dome tip (its ends' domes inside the length): for
 * parts placed between two points each frame.
 */
export function tubeY(scene: Scene, name: string, lengthM: number, rBottom: number, rTop: number,
  o: { belly?: number; bellyAt?: number; sides?: number } = {}): Mesh {
  return tube(scene, name, { x: 0, y: -lengthM / 2 + rBottom, z: 0 }, { x: 0, y: lengthM / 2 - rTop, z: 0 }, rBottom,
    rTop, o);
}

/** A horn, claw, spike or tusk: from a round root to a point, bent along `points` (root first). */
export function horn(scene: Scene, name: string, points: readonly Vec3[], rRoot: number,
  o: { flat?: number; sides?: number; side?: Vec3 } = {}): Mesh {
  const knots = points.map((at, i) => ({ at, r: rRoot * (1 - i / (points.length - 1)) ** 0.85, flat: o.flat }));
  return sweep(scene, name, knots, { sides: o.sides ?? 10, smooth: points.length > 2 ? 4 : 1, domes: [true, false],
    side: o.side });
}

/** A smooth ellipsoid: a sweep along y, `half` its half-sizes. */
export function blob(scene: Scene, name: string, at: Vec3, half: Vec3, sides = 16): Mesh {
  const rings: Knot[] = [];
  const steps = 10;
  for (let i = 0; i <= steps; i++) {
    const a = Math.PI * (i / steps - 0.5), r = Math.cos(a);
    rings.push({ at: { x: at.x, y: at.y + Math.sin(a) * half.y, z: at.z }, r: Math.max(0, r) * half.x,
      flat: half.z / half.x });
  }
  rings[0]!.r = 0;
  rings[steps]!.r = 0;
  return sweep(scene, name, rings, { sides, side: { x: 1, y: 0, z: 0 } });
}

/**
 * Merges the parts that never move against each other (same parent, same material) into one mesh each, so a fighter
 * of many small shapes costs few draws; `keep` stays apart (moved, faded or looked up on its own). Returns the parts
 * as they are now.
 */
export function mergeStill(parts: readonly Mesh[], keep: ReadonlySet<Mesh>): Mesh[] {
  const groups = new Map<string, Mesh[]>(), out: Mesh[] = [];
  for (const p of parts) {
    if (keep.has(p) || !p.parent || !p.material) { out.push(p); continue; }
    const key = `${p.parent.uniqueId}:${p.material.uniqueId}`;
    groups.set(key, [...groups.get(key) ?? [], p]);
  }
  for (const group of groups.values()) {
    if (group.length === 1) { out.push(group[0]!); continue; }
    const parent = group[0]!.parent!, first = group[0]!;
    // Each one's own place and turn baked in, all in the parent's frame.
    const data = group.map((m) => {
      const turn = m.rotationQuaternion ?? Quaternion.FromEulerVector(m.rotation);
      m.bakeTransformIntoVertices(Matrix.Compose(m.scaling, turn, m.position));
      return VertexData.ExtractFromMesh(m);
    });
    const all = data[0]!;
    all.merge(data.slice(1), true);
    const merged = new Mesh(first.name, first.getScene());
    all.applyToMesh(merged);
    merged.parent = parent;
    merged.material = first.material;
    merged.isPickable = false;
    for (const m of group) m.dispose();
    out.push(merged);
  }
  return out;
}
