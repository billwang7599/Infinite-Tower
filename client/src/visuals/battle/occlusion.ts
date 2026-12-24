import { damp, smoothstep, type Vec3 } from "@infinite-tower/shared";

/**
 * In the close view, another fighter standing in the way goes see-through: one near the line from the eye to you, near
 * the line from the eye to the locked foe (short of it), or right by the lens. Distances are on the ground, measured
 * from the fighter's edge (its radius taken off): at `fullM` or nearer it's at `alpha`, from `clearM` whole, smoothly
 * between, so walking out of the way never pops. `rate` eases the drawn alpha after that goal (see damp).
 */
export const SEE_THROUGH = {
  alpha: 0.4,
  line: { fullM: 0.3, clearM: 0.8 },
  lens: { fullM: 0.5, clearM: 1.1 },
  /** The foe's line stops this far (plus both radii) short of the foe: one standing beside it isn't in the way. */
  foeGapM: 0.2,
  rate: 10,
} as const;

interface Flat { x: number; z: number }

export interface SeenFrom {
  eye: Vec3;
  me: Vec3;
  other: Vec3;
  otherRadiusM: number;
  /** The locked foe and its radius, or null unlocked. */
  foe: (Vec3 & { radiusM?: number }) | null;
}

/** How far (on the ground) p is from the segment a to b. */
function toSegment(p: Flat, a: Flat, b: Flat): number {
  const lx = b.x - a.x, lz = b.z - a.z, len2 = lx * lx + lz * lz;
  const t = len2 > 1e-9 ? Math.min(1, Math.max(0, ((p.x - a.x) * lx + (p.z - a.z) * lz) / len2)) : 0;
  return Math.hypot(p.x - a.x - lx * t, p.z - a.z - lz * t);
}

const alphaAt = (edgeM: number, band: { fullM: number; clearM: number }): number =>
  SEE_THROUGH.alpha + (1 - SEE_THROUGH.alpha) * smoothstep(band.fullM, band.clearM, edgeM);

/** The alpha another fighter should be drawn at, seen from the eye: 1 whole, down to SEE_THROUGH.alpha in the way. */
export function seenGoal({ eye, me, other, otherRadiusM, foe }: SeenFrom): number {
  const { line, lens } = SEE_THROUGH;
  let goal = Math.min(
    alphaAt(toSegment(other, eye, me) - otherRadiusM, line),
    alphaAt(Math.hypot(other.x - eye.x, other.z - eye.z) - otherRadiusM, lens),
  );
  if (foe) {
    const fx = foe.x - eye.x, fz = foe.z - eye.z, len = Math.hypot(fx, fz);
    const short = (foe.radiusM ?? otherRadiusM) + otherRadiusM + SEE_THROUGH.foeGapM;
    if (len > short) {
      const k = (len - short) / len, end = { x: eye.x + fx * k, z: eye.z + fz * k };
      goal = Math.min(goal, alphaAt(toSegment(other, eye, end) - otherRadiusM, line));
    }
  }
  return goal;
}

/**
 * Any part of another fighter (backed to the wall, a boar's snout or a Kobold's arm circling by the eye) that comes this
 * near the lens fades out screen-door, so the view never fills with its inside: gone at `goneM` or nearer, whole from `clearM`,
 * smoothly between. Measured in 3D from the eye to the nearest point of the part's box. Only drawing changes.
 */
export const LENS_FADE = { goneM: 0.12, clearM: 0.4 } as const;

/**
 * A giant's thick arm or fist fills the view from further off than a snout, so its band starts further out: by how much
 * thicker than `fromM` it is (half, m), at most `mostM`.
 */
export const LENS_BULK = { fromM: 0.25, mostM: 0.45 } as const;
/** How whole a part `offM` from the eye is drawn, this thick (half, m). */
export function bulkShown(offM: number, halfM: number): number {
  const outM = Math.min(LENS_BULK.mostM, Math.max(0, halfM - LENS_BULK.fromM));
  return smoothstep(LENS_FADE.goneM + outM, LENS_FADE.clearM + 1.5 * outM, offM);
}

/** How far the eye is from the nearest point of the box min..max (0 inside it). */
export function toBox(eye: Vec3, min: Vec3, max: Vec3): number {
  const d = (v: number, lo: number, hi: number) => (v < lo ? lo - v : v > hi ? v - hi : 0);
  return Math.hypot(d(eye.x, min.x, max.x), d(eye.y, min.y, max.y), d(eye.z, min.z, max.z));
}

/** How whole a part with this box is drawn: 0 at the lens, 1 clear of it. */
export const lensShown = (eye: Vec3, min: Vec3, max: Vec3): number =>
  smoothstep(LENS_FADE.goneM, LENS_FADE.clearM, toBox(eye, min, max));

/**
 * The locked foe itself, circled round to the camera's side of you: standing between the eye and you it hides your
 * fighter, so its body goes see-through too, its weapon whole (the tell). Its middle must be `fromM` nearer the eye
 * than you for any of it, `fullM` for all, and within its own radius (and `sideM`) of the line: a foe in front of
 * you, or beside you, is never touched.
 */
export const LOCKED_THROUGH = { alpha: 0.4, fromM: 0.35, fullM: 0.9, sideM: 0.2 } as const;

/** The alpha the locked foe's body should be drawn at (1 whole), on the ground, seen from the eye. */
export function lockedSeenGoal(eye: Vec3, me: Vec3, foe: Vec3, foeRadiusM: number): number {
  const lx = me.x - eye.x, lz = me.z - eye.z, len = Math.hypot(lx, lz);
  if (len < 1e-6) return 1;
  const along = ((foe.x - eye.x) * lx + (foe.z - eye.z) * lz) / len, { alpha, fromM, fullM, sideM } = LOCKED_THROUGH;
  const nearer = smoothstep(fromM, fullM, len - along);
  const inLine = 1 - smoothstep(0.5 * foeRadiusM, foeRadiusM + sideM, toSegment(foe, eye, me));
  return 1 - (1 - alpha) * nearer * inLine;
}

/**
 * The eye in or by a fighter's trunk (its biggest part: lens.ts' trunkOf), the whole of it fades: a charge that ends
 * on the camera left the trunk gone at the lens but its legs and bristles solid all round the view. By where the eye is
 * alone, so no charge outruns it: gone at `goneM` from the trunk, whole from `clearM`.
 */
export const TRUNK_FADE = { goneM: 0.15, clearM: 0.7 } as const;
export const trunkShown = (toTrunkM: number): number => smoothstep(TRUNK_FADE.goneM, TRUNK_FADE.clearM, toTrunkM);

/** The drawn alpha, eased toward the goal; the last thousandth is snapped, so a fighter clear again is whole. */
export function easeSeen(alpha: number, goal: number, dt: number): number {
  const next = damp(alpha, goal, SEE_THROUGH.rate, dt);
  return Math.abs(next - goal) < 1e-3 ? goal : next;
}
