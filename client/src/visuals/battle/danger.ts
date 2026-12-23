/**
 * A danger swing's look (shared fight/weapons/danger.ts), on top of a fighter's pose: the blade drawn much further back
 * and shaking while it's held, the body leaning back into it, the free hand reaching out at the target. A foe's shows
 * from the swing's start (whole by 0.2 s, as it means to do one); a player's as they start to charge. Pose only: no
 * marker, no colour.
 */
import { FIXED_DT, type SwingData, type Vec3 } from "@infinite-tower/shared";
import { drawnBack } from "./weapons.js";

/** Whole this long after it shows. */
const RAMP_STEPS = Math.round(0.2 / FIXED_DT);
/** At full depth: the blade's extra draw (a share of DRAWBACK), the lean back (rad), the shake (of the blade's unit). */
export const DANGER_LOOK = { pull: 0.9, leanRad: 0.18, shake: 0.05, shakeHz: 9 };

/** 0..1: how far into its danger look a swing is drawn; 0 once its blade has gone live. */
export function dangerDepth(swing: SwingData | null, foe: boolean): number {
  if (!swing?.move || swing.step >= swing.liveAt) return 0;
  const shown = foe ? swing.step + swing.charge : swing.charge;
  return shown <= 0 ? 0 : Math.min(1, shown / RAMP_STEPS);
}

/** Held charging: the blade shakes. */
const shaking = (swing: SwingData): boolean => swing.charge > 0 && swing.step === swing.driveAt - 1;

const norm = ({ x, y, z }: Vec3): Vec3 => {
  const l = Math.hypot(x, y, z) || 1;
  return { x: x / l, y: y / l, z: z / l };
};

/** The blade at `depth`, shaking at `time` (s) while held charging. */
export function dangerBlade(blade: Vec3, swing: SwingData, depth: number, time: number): Vec3 {
  if (depth <= 0) return blade;
  const drawn = drawnBack(blade, DANGER_LOOK.pull * depth);
  if (!shaking(swing)) return drawn;
  const s = Math.sin(time * 2 * Math.PI * DANGER_LOOK.shakeHz) * DANGER_LOOK.shake * depth;
  return norm({ x: drawn.x + s, y: drawn.y - s * 0.5, z: drawn.z });
}

/** The free hand at `depth`: from where it was toward `reach`, out at the target. */
export const dangerOffHand = (off: Vec3, reach: Vec3, depth: number): Vec3 => ({
  x: off.x + (reach.x - off.x) * depth, y: off.y + (reach.y - off.y) * depth, z: off.z + (reach.z - off.z) * depth,
});

/** `edge` turned square to `blade` again. */
export function squareEdge(edge: Vec3, blade: Vec3): Vec3 {
  const d = edge.x * blade.x + edge.y * blade.y + edge.z * blade.z;
  return norm({ x: edge.x - d * blade.x, y: edge.y - d * blade.y, z: edge.z - d * blade.z });
}

interface Posed { blade: Vec3; edge: Vec3 | null; offHand: Vec3 }

/**
 * Lays a danger swing's look over a pose, its free hand reaching toward `reach` (in the model's frame) unless both
 * hands hold the hilt. Returns its depth, for what else the caller leans.
 */
export function overlayDanger(
  pose: Posed, swing: SwingData | null, foe: boolean, time: number, reach: Vec3, gripped = false,
): number {
  const depth = dangerDepth(swing, foe);
  if (depth <= 0 || !swing) return 0;
  pose.blade = dangerBlade(pose.blade, swing, depth, time);
  if (pose.edge) pose.edge = squareEdge(pose.edge, pose.blade);
  if (!gripped) pose.offHand = dangerOffHand(pose.offHand, reach, depth);
  return depth;
}
