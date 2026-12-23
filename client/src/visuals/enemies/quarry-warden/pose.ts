/**
 * The Quarry Warden's pose, from its state: each move's wind-up is a silhouette of its own, readable from under it.
 * Hammer: the right fist raised high over its head, leaning back. Sweep: the long left arm drawn far across its body,
 * twisted and crouched. Stomp (its danger move): rearing back on its right leg, the left knee drawn up high, both
 * arms low and thrown back for balance: from behind, a raised leg and a lean, never an arm up. Down: on its knees,
 * slumped forward, the chest core low. Radians; `hipsY` is meters above the feet.
 */
import type { EnemyState } from "@infinite-tower/shared";

export interface WardenPose {
  hipsY: number;
  /** Forward is positive. */
  lean: number;
  /** Turned toward its left (positive). */
  twist: number;
  /** Shoulder pitch: 0 hangs down, negative swings forward and up (-PI: straight up). */
  rightArm: number;
  /** The right arm swung in across its front (positive), so the fist comes down before it, not beside it. */
  rightIn: number;
  leftArm: number;
  /** The left arm swung across (positive: toward its right side), for the sweep. */
  leftSwing: number;
  /** Hip pitch: negative lifts the leg forward. */
  leftLeg: number;
  rightLeg: number;
  /** 0 standing, 1 kneeling. */
  kneel: number;
  /** How fast the drawn pose catches up (see dampFactor). */
  rate: number;
  /** The seams' and core's glow, 0..1 over its base. */
  glow: number;
}

export interface WardenMoment {
  state: EnemyState;
  stateTime: number;
  /** The move under way or last done, and its times. */
  move: string | null;
  windup: number;
  recover: number;
  duration: number;
  /** In its second phase. */
  raging: boolean;
}

export const STAND: WardenPose = {
  hipsY: 2.2, lean: 0.04, twist: 0, rightArm: -0.12, rightIn: 0, leftArm: -0.08, leftSwing: 0, leftLeg: 0, rightLeg: 0, kneel: 0,
  rate: 6, glow: 0,
};

const ease = (t: number): number => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const share = (time: number, of: number): number => ease(of > 0 ? time / of : 1);

/** Most of a wind-up's pose is reached in its first part, then creeps on: the tell is early, the timing late. */
function windupShare(time: number, windup: number): number {
  const reach = Math.min(0.45, windup * 0.4);
  return time < reach ? 0.85 * share(time, reach) : 0.85 + 0.15 * share(time - reach, windup - reach);
}

function hammer(m: WardenMoment): WardenPose {
  if (m.state === "giantWindup") {
    const k = windupShare(m.stateTime, m.windup);
    return { ...STAND, rightArm: -0.12 + (-3.0 + 0.12) * k, lean: -0.22 * k, twist: -0.15 * k, hipsY: 2.2 + 0.1 * k, rate: 9, glow: 0.3 * k };
  }
  // Down on the spot, then planted: its fist lies on the ground a moment (the opening), then comes back up.
  const lift = m.state === "giantRecover" ? share(m.stateTime - (m.duration - 0.45), 0.45) : 0;
  // The fist comes down in front of it (giant/blows.ts's circle, the fist part's place), its arm swung in.
  const planted = {
    ...STAND, rightArm: -1.0, rightIn: -0.4, lean: 0.7, twist: 0.12, hipsY: 1.55, rate: m.state === "giantStrike" ? 40 : 10,
  };
  if (lift <= 0) return planted;
  return { ...planted, rightArm: -1.0 + 0.88 * lift, rightIn: -0.4 * (1 - lift), lean: 0.7 - 0.66 * lift, hipsY: 1.55 + 0.65 * lift, rate: 8 };
}

function sweep(m: WardenMoment): WardenPose {
  if (m.state === "giantWindup") {
    const k = windupShare(m.stateTime, m.windup);
    return { ...STAND, leftArm: -1.25 * k, leftSwing: 1.35 * k, twist: -0.5 * k, hipsY: 2.2 - 0.35 * k, lean: 0.15 * k, rate: 9 };
  }
  if (m.state === "giantStrike") {
    return { ...STAND, leftArm: -1.35, leftSwing: -1.5, twist: 0.55, hipsY: 1.85, lean: 0.2, rate: 30 };
  }
  return { ...STAND, leftArm: -0.9, leftSwing: -1.1, twist: 0.4, hipsY: 1.95, lean: 0.15, rate: 3 };
}

function stomp(m: WardenMoment): WardenPose {
  if (m.state === "giantWindup") {
    const k = windupShare(m.stateTime, m.windup);
    return {
      ...STAND, leftLeg: -1.55 * k, rightLeg: 0.15 * k, lean: -0.42 * k, rightArm: -0.12 + 0.62 * k,
      leftArm: -0.08 + 0.58 * k, hipsY: 2.2 + 0.3 * k, rate: 8, glow: 0.8 * k,
    };
  }
  if (m.state === "giantStrike") return { ...STAND, leftLeg: 0.1, lean: 0.3, rightArm: -0.5, leftArm: -0.5, hipsY: 1.9, rate: 45, glow: 1 };
  return { ...STAND, lean: 0.25, hipsY: 1.95, rightArm: -0.3, leftArm: -0.3, rate: 4, glow: 0.3 };
}

function down(m: WardenMoment): WardenPose {
  const rise = share(m.stateTime - (m.duration - 0.9), 0.9);
  const knelt = { ...STAND, kneel: 1, hipsY: 1.05, lean: 0.62, rightArm: -0.75, leftArm: -0.75, rate: 7, glow: 0.6 };
  if (m.stateTime < 0.35) return { ...knelt, rate: 14 };
  return rise > 0 ? { ...knelt, kneel: 1 - rise, hipsY: 1.05 + 1.15 * rise, lean: 0.62 - 0.58 * rise, rate: 6 } : knelt;
}

export function wardenPose(m: WardenMoment): WardenPose {
  const raged = (p: WardenPose): WardenPose => (m.raging ? { ...p, glow: Math.max(p.glow, 0.45) } : p);
  switch (m.state) {
    case "giantDown": return raged(down(m));
    case "dead": return { ...STAND, kneel: 1, hipsY: 0.8, lean: 1.0, rightArm: -0.4, leftArm: -0.4, rate: 2, glow: 0 };
    case "giantWindup": case "giantStrike": case "giantRecover":
      if (m.move === "hammer") return raged(hammer(m));
      if (m.move === "sweep") return raged(sweep(m));
      if (m.move === "stomp") return raged(stomp(m));
      return raged(STAND);
    default: return raged(STAND);
  }
}
