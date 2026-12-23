import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { ringMesh, ringSurface } from "../../toon/rings.js";

/** A cross-section: its height, half-width and half-depth, and how far its middle sits off the axis. */
export interface Section { y: number; x: number; z: number; dz?: number; dx?: number }

export const RING_POINTS = 24;
/** Above 2 the ring squares off: a torso, not a pipe. */
export const ROUNDNESS = 2.3;

const signedPow = (v: number, p: number) => Math.sign(v) * Math.abs(v) ** p;

/** Sections bottom to top; smooth all round, with no crease at the seam or where an end meets its cap (rings.ts). */
export function loft(
  scene: Scene, name: string, sections: readonly Section[], roundness = ROUNDNESS, uRepeat = 1,
): Mesh {
  const rings = sections.map((s) => {
    const ring: number[] = [];
    for (let k = 0; k < RING_POINTS; k++) {
      const a = (2 * Math.PI * k) / RING_POINTS;
      ring.push((s.dx ?? 0) + s.x * signedPow(Math.sin(a), 2 / roundness), s.y,
        (s.dz ?? 0) + s.z * signedPow(Math.cos(a), 2 / roundness));
    }
    return ring;
  });
  return ringMesh(scene, name, ringSurface(rings, RING_POINTS, uRepeat));
}

export function sectionAt(sections: readonly Section[], y: number): Section {
  const i = sections.findIndex((s) => s.y >= y);
  if (i <= 0) return sections[Math.max(0, i)] ?? sections.at(-1)!;
  const a = sections[i - 1]!, b = sections[i]!, t = (y - a.y) / (b.y - a.y);
  const mix = (p: number, q: number) => p + (q - p) * t;
  return { y, x: mix(a.x, b.x), z: mix(a.z, b.z), dz: mix(a.dz ?? 0, b.dz ?? 0), dx: mix(a.dx ?? 0, b.dx ?? 0) };
}
