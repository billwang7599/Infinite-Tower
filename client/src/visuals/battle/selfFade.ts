import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import { type EnemyAttacks, smoothstep, type Vec3 } from "@infinite-tower/shared";
import type { Joints } from "./person/skeleton.js";
import { regionOf } from "./person/skin.js";

/**
 * In the close view your own head sits between the eye and a foe at sword's reach: a short foe's sword hip, low blade
 * and rising wind-up go in behind it. While it covers any of the locked foe your head (and hair) goes see-through, as
 * another fighter in the view's way does (occlusion.ts), so the foe's arms and blade are seen through it; clear of the
 * foe it's whole. Only by where things stand, never by what the foe is doing, so it's never a tell. Only drawing.
 */
export const SELF_HEAD_FADE = {
  /**
   * The least it's drawn: dithered at this it still reads as your head seen through, not as no head (under about
   * half, its dots on a dark arena read as a missing head).
   */
  alpha: 0.6,
  /** From the head's edge: the line to the foe this near (m) or nearer takes all the fade, from `clearM` none. */
  fullM: 0.02, clearM: 0.12,
  /** The foe is sampled across its width (its radius each way) and up its height at these shares. */
  heights: [0.3, 0.5, 0.7, 0.9],
  rate: 12,
  /**
   * Only where the foe's attacks matter: its reach (center to center, from your head to its feet) takes all the fade,
   * `outM` beyond it none, smoothstepped, so a foe far off down the line (a fight's start) never takes your head.
   * A foe with no reach of its own (another player) takes `reachM`, a sword's.
   */
  reachM: 2.4, outM: 0.6,
  /** The foe's height is measured as drawn (a boar is far lower than its rule's height) at most this often (s). */
  measureTime: 0.5,
} as const;

export interface FoeShape {
  /** Its feet. */
  at: Vec3;
  heightM: number;
  radiusM: number;
  /** How far off its attacks start (foeReachM); unset, SELF_HEAD_FADE.reachM. */
  reachM?: number;
}

/** How far off (center to center) a foe's close attacks start: its swings', lunges' and slams' trigger distances. */
export function foeReachM(attacks: EnemyAttacks | undefined): number {
  const { lunge, charge, pounce, slam, weapon } = attacks ?? {};
  const most = Math.max(0, weapon?.triggerDist ?? 0, lunge?.triggerDist ?? 0, slam?.triggerDist ?? 0,
    charge?.range ?? 0, pounce?.range ?? 0);
  return most > 0 ? most : SELF_HEAD_FADE.reachM;
}

/** How far `p` is from the segment `a` to `b`, and where along it (0 to 1). */
function toSegment(p: Vec3, a: Vec3, b: Vec3): { m: number; t: number } {
  const lx = b.x - a.x, ly = b.y - a.y, lz = b.z - a.z, len2 = lx * lx + ly * ly + lz * lz;
  const t = len2 > 1e-9 ? ((p.x - a.x) * lx + (p.y - a.y) * ly + (p.z - a.z) * lz) / len2 : 0;
  return { m: Math.hypot(p.x - a.x - lx * t, p.y - a.y - ly * t, p.z - a.z - lz * t), t };
}

/** How whole your head should be drawn (SELF_HEAD_FADE.alpha to 1), seen from `eye`, its middle and radius given. */
export function headSeenGoal(eye: Vec3, head: Vec3, headRadiusM: number, foe: FoeShape): number {
  const fx = foe.at.x - eye.x, fz = foe.at.z - eye.z, flat = Math.hypot(fx, fz);
  if (flat < 1e-6) return 1;
  // Across the view, on the ground: the foe's width as the eye sees it.
  const ax = fz / flat, az = -fx / flat;
  let nearest = Infinity;
  for (const share of SELF_HEAD_FADE.heights) {
    for (const side of [-1, 0, 1]) {
      const p = { x: foe.at.x + ax * side * foe.radiusM, y: foe.at.y + foe.heightM * share, z: foe.at.z + az * side * foe.radiusM };
      const { m, t } = toSegment(head, eye, p);
      if (t > 0 && t < 1) nearest = Math.min(nearest, m - headRadiusM);
    }
  }
  const { alpha, fullM, clearM, outM } = SELF_HEAD_FADE, reachM = foe.reachM ?? SELF_HEAD_FADE.reachM;
  const near = 1 - smoothstep(reachM, reachM + outM, Math.hypot(foe.at.x - head.x, foe.at.z - head.z));
  return 1 - (1 - alpha) * near * (1 - smoothstep(fullM, clearM, nearest));
}

/**
 * How the fade eases from neck to crown, as shares of the head's own fade: the neck keeps most of itself, so the head
 * stays joined to the shoulders rather than floating; the hair, seen from behind a dark round mass, goes further than
 * the face, so a dithered head never reads as a dark dotted ball. Hair (and its outline) by its material's name.
 */
export const HEAD_FADE_SHARES = { neck: 0.45, face: 1, hair: 1.25 } as const;

/**
 * How tall a foe is drawn now (m over `floorY`), from everything under its node; a foe the rule makes taller than it's
 * drawn (a boar, 2 × its radius) would take your head when it only stands beside it, under it.
 */
export function drawnHeightM(node: TransformNode, floorY: number): number | null {
  const { min, max } = node.getHierarchyBoundingVectors(true);
  return Number.isFinite(max.y) && max.y > min.y ? Math.max(0, max.y - floorY) : null;
}
export type HeadFadePart = keyof typeof HEAD_FADE_SHARES;

/** Which band of the fade a drawn part takes: under the neck (not the head), the hair, or the rest of the head. */
export function headFadePart(mesh: AbstractMesh, neck: readonly AbstractMesh[]): HeadFadePart {
  if (neck.some((n) => mesh === n || mesh.isDescendantOf(n))) return "neck";
  return mesh.material?.name.includes("hair") ? "hair" : "face";
}

/** How whole a part of this band is drawn while the head is drawn at `seen` (1 whole; never under nothing). */
export function headPartSeen(part: HeadFadePart, seen: number): number {
  return seen >= 1 ? 1 : Math.min(1, Math.max(0.05, 1 - (1 - seen) * HEAD_FADE_SHARES[part]));
}

/** Your head's parts (its face, ears and hair: all under the head joint), without what hangs on them. */
export const headMeshes = (meshes: readonly AbstractMesh[], joints: Joints): AbstractMesh[] =>
  meshes.filter((m) => m.isDescendantOf(joints.head));

/** Your neck's parts (and the collar round it), not the head's: faded with the head, so no solid stump is left. */
export const neckMeshes = (meshes: readonly AbstractMesh[], joints: Joints): AbstractMesh[] =>
  meshes.filter((m) => regionOf(m) === "neck" || (m.isDescendantOf(joints.neck) && !m.isDescendantOf(joints.head)));

/**
 * Everything drawn for these parts: each with what hangs on it, its ink outline hull above all. The hull is made
 * later, as the part is first drawn (toon/fighters.ts), so it isn't among the model's meshes; left whole, its inside
 * (a dark ball the head's size) filled every hole the head's dither left.
 */
export const headDrawn = (parts: readonly AbstractMesh[]): AbstractMesh[] =>
  parts.flatMap((m) => [m, ...m.getChildMeshes(false)]);

const lo = new Vector3(), hi = new Vector3();

/** The middle and radius of the box round these parts, as drawn now. */
export function headBall(parts: readonly AbstractMesh[]): { at: Vec3; radiusM: number } | null {
  if (parts.length === 0) return null;
  lo.setAll(Infinity);
  hi.setAll(-Infinity);
  for (const m of parts) {
    m.computeWorldMatrix(true);
    const box = m.getBoundingInfo().boundingBox;
    lo.minimizeInPlace(box.minimumWorld);
    hi.maximizeInPlace(box.maximumWorld);
  }
  // The box's corners stick out past a round head: its middle half-width, not its half-diagonal.
  const half = (hi.x - lo.x + hi.y - lo.y + hi.z - lo.z) / 6;
  return { at: { x: (lo.x + hi.x) / 2, y: (lo.y + hi.y) / 2, z: (lo.z + hi.z) / 2 }, radiusM: half };
}
