import type { Vec3 } from "@infinite-tower/shared";
import type { PropSpot } from "../models/place.js";
import { drawnAt, type Span } from "./detail.js";

/** A tree where it stands: its placing as a matrix, and the ball it fills, to tell whether it's in view. */
export interface Standing { x: number; y: number; z: number; matrix: Float32Array; centre: Vec3; radius: number }

/** `sizeM`: its model's reach and height; a spot's scale is tiles a metre. */
export function standing({ x, y = 0, z, scale, yaw }: PropSpot, sizeM: { halfWidthM: number; heightM: number }): Standing {
  const c = Math.cos(yaw) * scale, s = Math.sin(yaw) * scale, half = (sizeM.heightM * scale) / 2;
  return {
    x, y, z,
    matrix: new Float32Array([c, 0, -s, 0, 0, scale, 0, 0, s, 0, c, 0, x, y, z, 1]),
    centre: { x, y: y + half, z }, radius: Math.hypot(half, sizeM.halfWidthM * scale),
  };
}

/** The trees drawn at a detail, nearest first (what's behind is then mostly not drawn), of those `seen`. */
export function drawnNow(
  trees: readonly Standing[], eye: Vec3, span: Span, seen: (t: Standing) => boolean,
): Standing[] {
  const at: { t: Standing; d: number }[] = [];
  for (const t of trees) {
    const d = Math.hypot(t.x - eye.x, t.z - eye.z);
    if (drawnAt(d, span) && seen(t)) at.push({ t, d });
  }
  return at.sort((a, b) => a.d - b.d).map(({ t }) => t);
}
