import { VertexBuffer } from "@babylonjs/core/Buffers/buffer.js";
import type { Material } from "@babylonjs/core/Materials/material.js";
import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { Vec3 } from "@infinite-tower/shared";
import { fxNow } from "./fx/tier.js";
import { drawOnTop } from "./pixel.js";

export const TRAIL_TIME = 0.15;
const MAX_SAMPLES = 40;
const HILT_ALPHA = 0.2;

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

export const trailAlpha = (sample: TrailSample, time: number): number =>
  sample.alpha * Math.max(0, 1 - (time - sample.time) / TRAIL_TIME);

export interface Ribbon { mesh: Mesh; positions: Float32Array; colors: Float32Array }

export function buildRibbon(scene: Scene, name: string, pairs: number, material: Material): Ribbon {
  const positions = new Float32Array(pairs * 2 * 3), colors = new Float32Array(pairs * 2 * 4).fill(1);
  const indices: number[] = [];
  for (let i = 0; i < pairs - 1; i++) {
    const a = i * 2;
    indices.push(a, a + 1, a + 3, a, a + 3, a + 2);
  }
  const mesh = new Mesh(name, scene), data = new VertexData();
  Object.assign(data, { positions, colors, indices });
  data.applyToMesh(mesh, true);
  mesh.material = material;
  mesh.hasVertexAlpha = true;
  mesh.isPickable = false;
  mesh.alwaysSelectAsActiveMesh = true;
  mesh.setEnabled(false);
  return { mesh, positions, colors };
}

export function updateRibbon({ mesh, positions, colors }: Ribbon): void {
  mesh.updateVerticesData(VertexBuffer.PositionKind, positions);
  mesh.updateVerticesData(VertexBuffer.ColorKind, colors);
}

/**
 * A trail's shape by how it's swung: `reach` how much of the blade from the tip it covers when new, tapering to a
 * point at its old end; `heat` how hot its edge (above 1 blooms); `hilt` how faint its inner edge. A heavy is wide and
 * hot, a stab a thin lance near the point.
 */
export type TrailKind = "light" | "heavy" | "stab";
export const TRAIL_SHAPES: Record<TrailKind, { reach: number; heat: number; hilt: number }> = {
  light: { reach: 0.8, heat: 1.15, hilt: 0.12 },
  heavy: { reach: 1, heat: 1.5, hilt: 0.2 },
  stab: { reach: 0.22, heat: 1.3, hilt: 0.3 },
};

/** How much of its `reach` a sample keeps at `ageShare` (0 new, 1 at the trail's end): down to a point. */
export const trailWidthShare = (ageShare: number): number => Math.max(0, 1 - ageShare) ** 0.8;

export const trailKindOf = (swing: { attack: string; way: string } | null | undefined): TrailKind =>
  swing?.way === "stab" ? "stab" : swing?.attack === "heavy" ? "heavy" : "light";

export interface Slash extends Ribbon { trail: Trail; time: number }

export function buildSlash(scene: Scene, name: string, material: Material): Slash {
  const ribbon = buildRibbon(scene, `slash-${name}`, MAX_SAMPLES, material);
  drawOnTop(ribbon.mesh);
  return { ...ribbon, trail: newTrail(), time: 0 };
}

/** `kind`: how the swing is swung (trailKindOf), for the trail's shape (fx tiers past low). */
export function placeSlash(
  slash: Slash, visibility: number | null, edge: { base: Vec3; tip: Vec3 } | null, dt: number, kind: TrailKind = "light",
): void {
  slash.time += dt;
  sampleTrail(slash.trail, slash.time, visibility === null ? null : edge, visibility ?? 0);
  const { samples } = slash.trail, { positions, colors } = slash;
  slash.mesh.setEnabled(samples.length >= 2);
  if (samples.length < 2) return;
  if (fxNow().trailShape) return shapeSlash(slash, TRAIL_SHAPES[kind]);
  for (let i = 0; i < MAX_SAMPLES; i++) {
    const s = samples[Math.min(i, samples.length - 1)]!, alpha = i < samples.length ? trailAlpha(s, slash.time) : 0;
    positions.set([s.base.x, s.base.y, s.base.z, s.tip.x, s.tip.y, s.tip.z], i * 6);
    colors[i * 8 + 3] = alpha * HILT_ALPHA;
    colors[i * 8 + 7] = alpha;
  }
  updateRibbon(slash);
}

function shapeSlash(slash: Slash, shape: (typeof TRAIL_SHAPES)[TrailKind]): void {
  const { samples } = slash.trail, { positions, colors } = slash;
  for (let i = 0; i < MAX_SAMPLES; i++) {
    const s = samples[Math.min(i, samples.length - 1)]!, alpha = i < samples.length ? trailAlpha(s, slash.time) : 0;
    const w = shape.reach * trailWidthShare((slash.time - s.time) / TRAIL_TIME), { base, tip } = s;
    positions.set([
      tip.x + (base.x - tip.x) * w, tip.y + (base.y - tip.y) * w, tip.z + (base.z - tip.z) * w, tip.x, tip.y, tip.z,
    ], i * 6);
    const hot = shape.heat * (0.55 + 0.45 * alpha);
    colors.set([0.55, 0.6, 0.7, alpha * shape.hilt, hot, hot, hot, alpha], i * 8);
  }
  updateRibbon(slash);
}
