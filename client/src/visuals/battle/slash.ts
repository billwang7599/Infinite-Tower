import { VertexBuffer } from "@babylonjs/core/Buffers/buffer.js";
import type { Material } from "@babylonjs/core/Materials/material.js";
import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { smoothstep, type Vec3 } from "@infinite-tower/shared";
import { drawOnTop, keepSharp } from "./pixel.js";

export const TRAIL_TIME = 0.15;
const MAX_SAMPLES = 40;

export interface TrailSample { time: number; base: Vec3; tip: Vec3; alpha: number }
export interface Trail { samples: TrailSample[]; broken: boolean }

export const newTrail = (): Trail => ({ samples: [], broken: false });

export function sampleTrail(trail: Trail, time: number, edge: { base: Vec3; tip: Vec3 } | null, alpha: number): void {
  const { samples } = trail;
  if (edge && trail.broken) samples.length = 0;
  trail.broken = !edge;
  if (edge) samples.push({ time, ...edge, alpha });
  const old = samples.findIndex((s) => time - s.time <= TRAIL_TIME + 1e-9);
  samples.splice(0, old < 0 ? samples.length : Math.max(old, samples.length - MAX_SAMPLES));
}

export interface Ribbon { mesh: Mesh; positions: Float32Array; colors: Float32Array }

export function buildRibbon(scene: Scene, name: string, pairs: number, material: Material): Ribbon {
  const positions = new Float32Array(pairs * 2 * 3), colors = new Float32Array(pairs * 2 * 4).fill(1);
  const indices: number[] = [];
  for (let i = 0; i < pairs - 1; i++) {
    const a = i * 2;
    indices.push(a, a + 1, a + 3, a, a + 3, a + 2);
  }
  return { mesh: stripMesh(scene, name, positions, colors, indices, material), positions, colors };
}

function stripMesh(
  scene: Scene, name: string, positions: Float32Array, colors: Float32Array, indices: number[], material: Material,
): Mesh {
  const mesh = new Mesh(name, scene), data = new VertexData();
  Object.assign(data, { positions, colors, indices });
  data.applyToMesh(mesh, true);
  mesh.material = material;
  mesh.hasVertexAlpha = true;
  mesh.isPickable = false;
  mesh.alwaysSelectAsActiveMesh = true;
  mesh.setEnabled(false);
  return mesh;
}

export function updateRibbon({ mesh, positions, colors }: Ribbon): void {
  mesh.updateVerticesData(VertexBuffer.PositionKind, positions);
  mesh.updateVerticesData(VertexBuffer.ColorKind, colors);
}

/**
 * A trail's shape by how it's swung: a streak along the tip's path, `bandM` wide in from the tip where it's new and
 * tapering to a point at its old end; `alpha` its brightest line, `heat` how hot that is where it's new (above 1
 * blooms). A heavy is wide and hot; a stab a thin lance, its band turned to the eye (its tip runs along the blade).
 */
export type TrailKind = "light" | "heavy" | "stab";
export const TRAIL_SHAPES: Record<TrailKind, { bandM: number; alpha: number; heat: number }> = {
  light: { bandM: 0.24, alpha: 0.95, heat: 1.05 },
  heavy: { bandM: 0.34, alpha: 1, heat: 1.4 },
  stab: { bandM: 0.09, alpha: 0.8, heat: 1.1 },
};

/**
 * Across the streak, from past the tip in towards the hilt: where each line runs (shares of the band) and how much of
 * the row's alpha it has. Nothing at both edges, so neither shows as an edge; brightest by the tip.
 */
export const TRAIL_ACROSS: readonly { at: number; alpha: number }[] = [
  { at: -0.12, alpha: 0 }, { at: 0.08, alpha: 1 }, { at: 0.3, alpha: 0.4 }, { at: 0.62, alpha: 0.08 }, { at: 1, alpha: 0 },
];

/** How much of its band a row keeps at `ageShare` (0 new, 1 at the trail's end): down to a point. */
export const trailWidthShare = (ageShare: number): number => Math.max(0, 1 - ageShare) ** 0.6;

/** How bright a row still is at `ageShare`: most of it by the blade, a long soft tail. */
export const trailFade = (ageShare: number): number => Math.max(0, 1 - ageShare) ** 1.15;

/** Let go of by the blade (the cut met something, or ended), the streak's front end is soft over this share of it. */
const LOOSE_FRONT_SHARE = 0.5;
/** A row this near the eye (m) is gone, whole from the second: a blade swung past the lens would cover the view. */
const TRAIL_LENS_M = [0.7, 1.6] as const;

/**
 * A streak has its whole band this far (m) from the eye and further; nearer, the band narrows in step, so it's no wider
 * in the view: a foe's cut swept past the lens stays a streak, not a slab over you both.
 */
export const TRAIL_WHOLE_BAND_M = 5;
export const trailBandShare = (eyeToTipM: number): number => Math.min(1, eyeToTipM / TRAIL_WHOLE_BAND_M);

export const trailKindOf = (swing: { attack: string; way: string } | null | undefined): TrailKind =>
  swing?.way === "stab" ? "stab" : swing?.attack === "heavy" ? "heavy" : "light";

const sub = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const lerp = (a: Vec3, b: Vec3, k: number): Vec3 =>
  ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k });
const lengthOf = (v: Vec3): number => Math.hypot(v.x, v.y, v.z);
const cross = (a: Vec3, b: Vec3): Vec3 =>
  ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });

/** Past this turn (rad, near a half turn) between two samples there's no telling which way round it went. */
const MAX_ARC_RAD = 2.9;

/** The blade between two samples: turned about its hilt, so few samples still draw an arc, never a straight chord. */
export function bladeBetween(a: TrailSample, b: TrailSample, k: number): { base: Vec3; tip: Vec3 } {
  const base = lerp(a.base, b.base, k), da = sub(a.tip, a.base), db = sub(b.tip, b.base);
  const la = lengthOf(da), lb = lengthOf(db);
  const cos = la && lb ? (da.x * db.x + da.y * db.y + da.z * db.z) / (la * lb) : 1;
  const angle = Math.acos(Math.max(-1, Math.min(1, cos))), s = Math.sin(angle);
  if (angle < 1e-3 || angle > MAX_ARC_RAD) return { base, tip: lerp(a.tip, b.tip, k) };
  const len = la + (lb - la) * k, wa = (Math.sin((1 - k) * angle) / s / la) * len, wb = (Math.sin(k * angle) / s / lb) * len;
  return { base, tip: { x: base.x + da.x * wa + db.x * wb, y: base.y + da.y * wa + db.y * wb, z: base.z + da.z * wa + db.z * wb } };
}

/** Rows along the streak, newest first, evenly spaced in time whatever the frame rate gave. */
const ROWS = 40, LINES = TRAIL_ACROSS.length;

export interface Slash { mesh: Mesh; positions: Float32Array; colors: Float32Array; trail: Trail; time: number }

/** `over`: drawn over everything (a foe's, so its swing is never hidden); else behind what it's behind (your own). */
export function buildSlash(scene: Scene, name: string, material: Material, over = true): Slash {
  const positions = new Float32Array(ROWS * LINES * 3), colors = new Float32Array(ROWS * LINES * 4);
  const indices: number[] = [];
  for (let r = 0; r < ROWS - 1; r++) {
    for (let l = 0; l < LINES - 1; l++) {
      const a = r * LINES + l, b = a + LINES;
      indices.push(a, a + 1, b + 1, a, b + 1, b);
    }
  }
  const mesh = stripMesh(scene, `slash-${name}`, positions, colors, indices, material);
  if (over) drawOnTop(mesh);
  else keepSharp(mesh);
  return { mesh, positions, colors, trail: newTrail(), time: 0 };
}

/** `kind`: how the swing is swung (trailKindOf), for the trail's shape. */
export function placeSlash(
  slash: Slash, visibility: number | null, edge: { base: Vec3; tip: Vec3 } | null, dt: number, kind: TrailKind = "light",
): void {
  slash.time += dt;
  sampleTrail(slash.trail, slash.time, visibility === null ? null : edge, visibility ?? 0);
  const { samples, broken } = slash.trail;
  slash.mesh.setEnabled(samples.length >= 2);
  if (samples.length < 2) return;
  const eye = slash.mesh.getScene().activeCamera?.globalPosition ?? null;
  shapeSlash(slash, samples, broken, TRAIL_SHAPES[kind], kind === "stab", eye);
  slash.mesh.updateVerticesData(VertexBuffer.PositionKind, slash.positions);
  slash.mesh.updateVerticesData(VertexBuffer.ColorKind, slash.colors);
}

function shapeSlash(
  { positions, colors, time }: Slash, samples: readonly TrailSample[], loose: boolean,
  shape: (typeof TRAIL_SHAPES)[TrailKind], toEye: boolean, eye: Vec3 | null,
): void {
  const first = samples[0]!, last = samples.at(-1)!, span = Math.max(1e-6, last.time - first.time);
  // A stab's band lies across its way and the line to the eye; any other's along the blade.
  const way = sub(last.tip, first.tip), side = toEye && eye ? cross(way, sub(eye, last.tip)) : null;
  const sideM = side ? lengthOf(side) : 0;
  let at = samples.length - 1;
  for (let r = 0; r < ROWS; r++) {
    const back = r / (ROWS - 1), t = last.time - back * span;
    while (at > 1 && samples[at - 1]!.time > t) at--;
    const a = samples[at - 1]!, b = samples[at]!, k = (t - a.time) / Math.max(1e-6, b.time - a.time);
    const { base, tip } = bladeBetween(a, b, Math.max(0, Math.min(1, k)));
    const age = Math.min(1, (time - t) / TRAIL_TIME), eyeM = eye ? lengthOf(sub(eye, tip)) : Infinity;
    const bandM = shape.bandM * trailWidthShare(Math.max(age, back)) * trailBandShare(eyeM);
    const inward = sub(base, tip), bladeM = lengthOf(inward) || 1;
    const front = loose ? smoothstep(0, LOOSE_FRONT_SHARE, back) : 1;
    const near = smoothstep(TRAIL_LENS_M[0], TRAIL_LENS_M[1], eyeM);
    const fade = trailFade(Math.max(age, back)), alpha = (a.alpha + (b.alpha - a.alpha) * k) * shape.alpha * fade * front * near;
    const hot = 0.6 + (shape.heat - 0.6) * fade;
    TRAIL_ACROSS.forEach((line, l) => {
      const v = r * LINES + l, m = line.at * bandM;
      const [across, len, off] = side && sideM > 1e-6 ? [side, sideM, m - bandM / 3] : [inward, bladeM, m];
      positions.set([tip.x + (across.x / len) * off, tip.y + (across.y / len) * off, tip.z + (across.z / len) * off], v * 3);
      colors.set([hot * 0.94, hot * 0.97, hot, alpha * line.alpha], v * 4);
    });
  }
}
