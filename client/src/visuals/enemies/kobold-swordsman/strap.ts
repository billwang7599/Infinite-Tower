import type { Vec3 } from "@infinite-tower/shared";
import type { Knot } from "../form.js";
import { sectionAt, type Section } from "../../battle/person/loft.js";

/** A shape the strap lies on: lofted sections (with their ring's roundness) or an ellipsoid. */
export type Body = { sections: readonly Section[]; roundness: number } | { at: Vec3; half: Vec3 };

export const STRAP_R = 0.022, STRAP_FLAT = 0.5, STRAP_WIDE = 1.8;
/** The strap's half-thickness, so its inner face lies on the body; plus a hair so the outline never fights it. */
const LIFT_M = STRAP_R * STRAP_FLAT + 0.003;

/** Over the shoulder the body curves under the flat strap's width, so it sits a little prouder there. */
const ARC_LIFT_M = 0;

export function insideBody(bodies: readonly Body[], p: Vec3): boolean {
  return bodies.some((body) => {
    if ("at" in body) {
      const q = (p.x - body.at.x) / body.half.x, r = (p.y - body.at.y) / body.half.y, s = (p.z - body.at.z) / body.half.z;
      return q * q + r * r + s * s <= 1;
    }
    const lo = body.sections[0]!.y, hi = body.sections.at(-1)!.y;
    if (p.y < lo || p.y > hi) return false;
    const c = sectionAt(body.sections, p.y), e = body.roundness;
    return Math.abs((p.x - (c.dx ?? 0)) / c.x) ** e + Math.abs((p.z - (c.dz ?? 0)) / c.z) ** e <= 1;
  });
}

/** How far from `from` along unit `dir` the bodies end (marched outward, so a point already outside gives 0). */
export function surfaceAlong(bodies: readonly Body[], from: Vec3, dir: Vec3): number {
  let last = 0;
  for (let t = 0; t <= 0.4; t += 0.002) {
    if (insideBody(bodies, { x: from.x + dir.x * t, y: from.y + dir.y * t, z: from.z + dir.z * t })) last = t;
  }
  return last;
}

/**
 * A baldric from the sword hip (tucked under the belt) up the chest and over the off shoulder, each knot set on the
 * drawn body's surface, so it follows every build's bulk instead of sinking between fixed points.
 */
export function strapKnots(bodies: readonly Body[], b: number): Knot[] {
  const knot = (at: Vec3): Knot => ({ at, r: STRAP_R, wide: STRAP_WIDE, flat: STRAP_FLAT });
  const out: Knot[] = [];
  // Up the front: a straight line in x and y, its depth from the body ahead of the chest's axis.
  const hip = { x: 0.14 * b, y: -0.03 }, shoulder = { x: -0.17 * b, y: 0.44 };
  for (let i = 0; i <= 8; i++) {
    const t = i / 8, x = hip.x + (shoulder.x - hip.x) * t, y = hip.y + (shoulder.y - hip.y) * t;
    const from = { x, y, z: 0.05 }, d = surfaceAlong(bodies, from, { x: 0, y: 0, z: 1 });
    out.push(knot({ x, y, z: from.z + d + LIFT_M }));
  }
  // Over the shoulder: rays fanned up and back from inside it, so it drapes over and ends down the back.
  const pivot = { x: shoulder.x, y: 0.4, z: 0.08 };
  for (const a of [0.95, 1.35, 1.75, 2.15]) {
    const dir = { x: 0, y: Math.sin(a), z: Math.cos(a) }, w = STRAP_R * STRAP_WIDE;
    // Its width lies across the shoulder, whose ball rises toward the arm: rest it on the highest point under it.
    const d = Math.max(...[-w, 0, w].map((dx) => surfaceAlong(bodies, { ...pivot, x: pivot.x + dx }, dir))) + LIFT_M + ARC_LIFT_M;
    out.push(knot({ x: pivot.x, y: pivot.y + dir.y * d, z: pivot.z + dir.z * d }));
  }
  return out;
}
