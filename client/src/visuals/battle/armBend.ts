import type { Vec3 } from "@infinite-tower/shared";

export interface ArmBones { upperM: number; foreM: number }

export const unit = (x: number, y: number, z: number): Vec3 => {
  const l = Math.hypot(x, y, z);
  return { x: x / l, y: y / l, z: z / l };
};

/**
 * How far a held weapon's arm may bend, as a real one can: the elbow folds at most `elbowFoldRad` from straight, and
 * the blade leans back toward the elbow at most `wristRad` from the forearm (past it the wrist would bend backward).
 */
export const JOINT_LIMITS = { elbowFoldRad: (145 * Math.PI) / 180, wristRad: (125 * Math.PI) / 180 } as const;

const dot3 = (a: Vec3, b: Vec3): number => a.x * b.x + a.y * b.y + a.z * b.z;

interface Bent { axis: Vec3; d: number; along: number; out: number; bend: Vec3 }

/** The hand stops at arm's length, and no nearer the shoulder than the elbow can fold. */
function bendOf(shoulder: Vec3, target: Vec3, bones: ArmBones, pole: Vec3): Bent {
  const { upperM: a, foreM: b } = bones;
  const dx = target.x - shoulder.x, dy = target.y - shoulder.y, dz = target.z - shoulder.z;
  const toTarget = Math.hypot(dx, dy, dz);
  const axis = toTarget > 1e-9 ? { x: dx / toTarget, y: dy / toTarget, z: dz / toTarget } : { x: 0, y: 0, z: 1 };
  const nearest = Math.sqrt(a * a + b * b + 2 * a * b * Math.cos(JOINT_LIMITS.elbowFoldRad));
  const d = Math.min(a + b, Math.max(Math.abs(a - b), nearest, 1e-4, toTarget));
  const along = (a * a - b * b + d * d) / (2 * d), out = Math.sqrt(Math.max(0, a * a - along * along));
  const p = dot3(pole, axis);
  let bend = { x: pole.x - axis.x * p, y: pole.y - axis.y * p, z: pole.z - axis.z * p };
  if (Math.hypot(bend.x, bend.y, bend.z) < 1e-6) bend = { x: -axis.z, y: 0, z: axis.x };
  if (Math.hypot(bend.x, bend.y, bend.z) < 1e-6) bend = { x: 1, y: 0, z: 0 };
  return { axis, d, along, out, bend: unit(bend.x, bend.y, bend.z) };
}

/** Each arm's last way round (keyed by its upper arm), so a turn nearly as short either way doesn't flicker between. */
const lastWay = new WeakMap<object, number>();
/** The wrist's turn eases in over about `turnRad`, aiming `aimInsideRad` inside the limit so it ends up within it. */
const WRIST_EASE = { turnRad: 0.15, aimInsideRad: (10 * Math.PI) / 180 } as const;
/** How much longer (rad) the turn its last way round may be and still be taken. */
const KEEP_WAY_RAD = 0.5;

/**
 * The pole turned round the shoulder-to-hand line, the least way that keeps the wrist within `JOINT_LIMITS.wristRad`
 * of the blade (`blade`, a unit vector): the elbow moves, never the hand or the blade. As far as it can, if no turn is
 * enough. `arm` keys the way round it took last.
 */
export function wristPole(
  shoulder: Vec3, target: Vec3, bones: ArmBones, pole: Vec3, blade: Vec3, arm: object | null = null,
): Vec3 {
  const { axis, d, along, out, bend: u } = bendOf(shoulder, target, bones, pole);
  if (out < 1e-6) return pole;
  const v = { x: axis.y * u.z - axis.z * u.y, y: axis.z * u.x - axis.x * u.z, z: axis.x * u.y - axis.y * u.x };
  // The forearm (elbow to hand) is axis·(d − along) − out·(u cos θ + v sin θ), θ the turn from u.
  const least = bones.foreM * Math.cos(JOINT_LIMITS.wristRad - WRIST_EASE.aimInsideRad);
  const k = (d - along) * dot3(axis, blade);
  const uw = dot3(u, blade), vw = dot3(v, blade), r = Math.hypot(uw, vw);
  if (k - out * uw >= least - 1e-9 || r < 1e-9) return pole;
  const worst = Math.atan2(vw, uw), c = (k - least) / (out * r);
  const wrap = (rad: number) => Math.atan2(Math.sin(rad), Math.cos(rad));
  let turn = wrap(worst + Math.PI);
  if (c > -1) {
    const [near, far] = [wrap(worst + Math.acos(c)), wrap(worst - Math.acos(c))]
      .sort((x, y) => Math.abs(x) - Math.abs(y)) as [number, number];
    const last = arm && lastWay.get(arm);
    turn = last && Math.sign(far) === last && Math.abs(far) - Math.abs(near) < KEEP_WAY_RAD ? far : near;
  }
  if (arm) lastWay.set(arm, Math.sign(turn) || 1);
  // The least turn grows from nothing as fast as a square root, which would snap the elbow round; eased, it starts
  // slow and falls just short, so it aims a little inside the limit.
  turn *= Math.abs(turn) / (Math.abs(turn) + WRIST_EASE.turnRad);
  const cos = Math.cos(turn), sin = Math.sin(turn);
  return { x: u.x * cos + v.x * sin, y: u.y * cos + v.y * sin, z: u.z * cos + v.z * sin };
}

export function reachArm(shoulder: Vec3, target: Vec3, bones: ArmBones, pole: Vec3): { elbow: Vec3; hand: Vec3 } {
  const { axis, d, along, out, bend } = bendOf(shoulder, target, bones, pole);
  return {
    elbow: {
      x: shoulder.x + axis.x * along + bend.x * out,
      y: shoulder.y + axis.y * along + bend.y * out,
      z: shoulder.z + axis.z * along + bend.z * out,
    },
    hand: { x: shoulder.x + axis.x * d, y: shoulder.y + axis.y * d, z: shoulder.z + axis.z * d },
  };
}
