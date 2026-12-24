/** How a person stands and moves: a pose is where the hips, chest, head, hands and feet are, in the sprite's pixels. */
import { aimed, joint, placed, reach, turned, WORLD, type Frame, type V3 } from "./space.js";

/** A person's measurements, in pixels. */
export interface Build {
  /** The hip joints' height standing, and each leg bone's length. */
  hipY: number;
  thigh: number;
  shin: number;
  /** Half the way between the hip joints, and between the shoulders. */
  hipX: number;
  shoulderX: number;
  /** From the hips' middle up to the shoulders, and to the neck's top. */
  shoulderUp: number;
  neckUp: number;
  upperArm: number;
  foreArm: number;
  /** How broad the trunk and limbs are, against the first one drawn. */
  bulk: number;
  /** How long its steps are, against a person's. */
  stride: number;
  /** Where the ankle is over the ball of the foot, standing: up, and how far back. */
  ankle: readonly [up: number, back: number];
  /** How far the head is carried ahead of the neck. */
  headAhead: number;
  /** Everything drawn this many times bigger than measured here. */
  size?: number;
}

export interface Leg {
  footZ: number;
  footY: number;
  toe: number;
  out: number;
  /** How far to its own side the foot is set, past straight under the hip. */
  wide?: number;
}
export interface Arm {
  swing: number;
  out: number;
  bend: number;
  /** The hand put at a place instead, in the chest's space: where, which way the elbow goes, and which way the thumb points. */
  rest?: { hand: V3; elbow: V3; thumb: V3 };
}

export interface Pose {
  /** The body's rise from standing, whole pixels, so the head's drawing never crawls. */
  rise: number;
  lean: number;
  hipTurn: number;
  chestTurn: number;
  /** The breath: how far the chest and shoulders are lifted, 0 to 1. */
  breath: number;
  /** [left, right]. */
  legs: readonly [Leg, Leg];
  arms: readonly [Arm, Arm];
  /** How far loose cloth and hair stream behind, and which way they sway (-1 to 1). */
  stream: number;
  sway: number;
  eyes: "open" | "shut";
  /** The hips pushed to the left, and leaned down to the left (radians), the shoulders evening it out. */
  shift?: number;
  tilt?: number;
}

export type Gait = "stand" | "walk" | "run";

/** How many drawings each gait has, and how far a person goes in one round of them, in pixels. */
export const GAITS = {
  stand: { frames: 3 },
  walk: { frames: 8, reachPx: 11.5, planted: 0.56 },
  run: { frames: 8, reachPx: 15, planted: 0.3 },
} as const;

/** The ground covered in one round of steps, so a planted foot stays where it is on the ground. */
export const strideOf = (gait: "walk" | "run", build: Build): number =>
  (2 * GAITS[gait].reachPx * build.stride * (build.size ?? 1)) / GAITS[gait].planted;

const TURN = Math.PI * 2;
const wrap = (t: number) => t - Math.floor(t);
const ease = (t: number) => t * t * (3 - 2 * t);

function standing(breath: number, eyes: Pose["eyes"]): Pose {
  return {
    rise: 0, lean: 0, hipTurn: 0, chestTurn: 0, breath, stream: 0, sway: 0, eyes,
    legs: [{ footZ: 0.8, footY: 0, toe: 0, out: 0.22 }, { footZ: -0.8, footY: 0, toe: 0, out: 0.22 }],
    arms: [{ swing: 0, out: 0.24, bend: 0.3 }, { swing: -0.06, out: 0.24, bend: 0.34 }],
  };
}

/** One leg at `t` of its round: planted and carried straight back under the body, then lifted and swung ahead. */
function step(t: number, gait: "walk" | "run"): Leg {
  const { reachPx: reachZ, planted } = GAITS[gait], run = gait === "run";
  const out = 0.06;
  if (t < planted) {
    const k = t / planted, off = Math.max(0, (k - 0.65) / 0.35);
    // Heel first, flat, then up on the toes.
    return { footZ: reachZ * (1 - 2 * k), footY: off * off * (run ? 3 : 2.4), toe: k < 0.2 && !run ? -0.32 * (1 - k / 0.2) : off * 0.7, out };
  }
  const k = (t - planted) / (1 - planted), up = Math.sin(Math.PI * Math.min(1, k * (run ? 1.05 : 1.1)));
  return {
    footZ: reachZ * (-1 + 2 * ease(k)) - (run ? 5 * Math.sin(Math.PI * k) * (1 - k) : 0),
    footY: (run ? 9.5 : 3.2) * up + (1 - k) ** 2 * (run ? 3 : 2.4),
    toe: (run ? 1.15 : 0.75) * (1 - k) - (k > 0.8 ? (run ? 0.1 : 0.32) * ((k - 0.8) / 0.2) : 0), out,
  };
}

function moving(gait: "walk" | "run", t: number): Pose {
  const run = gait === "run", swing = Math.cos(TURN * t), arm = run ? 0.62 : 0.42;
  // The left leg is ahead at t = 0, so the right arm is.
  const armAt = (s: number): Arm => ({
    swing: s * arm + (run ? 0.05 : 0), out: run ? 0.2 : 0.13, bend: run ? 1.45 + s * 0.25 : 0.32 + Math.max(0, s) * 0.3,
  });
  const twice = Math.cos(TURN * 2 * (t - (run ? GAITS.run.planted / 2 : 0.03)));
  return {
    rise: run ? Math.round(0.4 - 1.5 * twice) : Math.round(-0.45 - 0.55 * twice),
    lean: run ? 0.2 : 0.05, hipTurn: -swing * (run ? 0.2 : 0.14), chestTurn: swing * (run ? 0.26 : 0.15), breath: 0,
    stream: run ? 1 : 0.35, sway: Math.sin(TURN * t), eyes: "open",
    legs: [step(wrap(t), gait), step(wrap(t + 0.5), gait)], arms: [armAt(-swing), armAt(swing)],
  };
}

/** Standing's drawings: breath out, breath in, and a blink. */
export function poseOf(gait: Gait, frame: number): Pose {
  if (gait === "stand") return standing(frame === 1 ? 1 : 0, frame === 2 ? "shut" : "open");
  return moving(gait, frame / GAITS[gait].frames);
}

/** What a hand has in it, for how its arm hangs. */
export type Load = "blade" | "long blade" | "shield" | "light" | null;

/** Loaded arms swing less, each held the way its load is carried: a blade low, a long one up and out, a shield close. */
export function carrying(pose: Pose, loads: readonly [Load, Load]): Pose {
  const hold = (arm: Arm, load: Load): Arm => {
    switch (load) {
      case "blade": return { swing: arm.swing * 0.5 - 0.05, out: 0.3, bend: 0.35 + arm.bend * 0.12 };
      case "long blade": return { swing: arm.swing * 0.3, out: 0.34, bend: 1.15 };
      case "shield": return { swing: arm.swing * 0.3 + 0.1, out: 0.26, bend: 0.85 };
      case "light": return { out: arm.out, swing: arm.swing * 0.6, bend: 0.3 + arm.bend * 0.3 };
      case null: return arm;
    }
  };
  return { ...pose, arms: [hold(pose.arms[0], loads[0]), hold(pose.arms[1], loads[1])] };
}

export interface Limb { from: V3; mid: V3; end: V3; frame: Frame }
export interface Skeleton {
  build: Build;
  pose: Pose;
  hips: Frame;
  chest: Frame;
  /** At the chin's height, never turned, so the face is one drawing for each way it faces. */
  head: Frame;
  /** [left, right], hip to ankle; its frame is the foot's. */
  legs: readonly [Limb, Limb];
  /** [left, right], shoulder to wrist; its frame is the hand's: y along the forearm, z the thumb's way. */
  arms: readonly [Limb, Limb];
}

export function skeletonOf(build: Build, pose: Pose): Skeleton {
  const { shift = 0, tilt = 0 } = pose, waist: V3 = [shift, build.hipY + pose.rise, 0];
  const hips = joint(WORLD, waist, pose.lean * 0.4, pose.hipTurn, tilt);
  const spine = joint(WORLD, waist, pose.lean, pose.chestTurn, -tilt * 0.6);
  const lift = pose.breath * 0.8;
  const chest = { ...spine, at: spine.at };
  const neck = joint(WORLD, waist, pose.lean, 0, -tilt * 0.4);
  const top = joint(neck, [0, build.neckUp + lift, 0]).at;
  const head: Frame = { ...WORLD, at: [Math.round(top[0]), Math.round(top[1]), Math.round(top[2] + build.headAhead) + 1] };
  const leg = (s: 1 | -1, { footZ, footY, toe, out, wide = 0 }: Leg): Limb => {
    const from = joint(hips, [s * build.hipX, 0, 0]).at;
    const ankle: V3 = [s * (build.hipX * 0.9 + wide), build.ankle[0] + footY * build.stride, footZ * build.stride - build.ankle[1]];
    const { mid, end } = reach(from, ankle, build.thigh, build.shin, [s * (0.15 + out * 0.6), 0, 1]);
    return { from, mid, end, frame: joint({ ...WORLD, at: end }, [0, 0, 0], toe, s * out) };
  };
  const arm = (s: 1 | -1, { swing, out, bend, rest }: Arm): Limb => {
    const shoulder = joint(chest, [s * build.shoulderX, build.shoulderUp + lift, -0.5], -swing, 0, -s * out);
    if (rest) {
      const { mid, end } = reach(shoulder.at, placed(chest, rest.hand), build.upperArm, build.foreArm, turned(chest, rest.elbow));
      return { from: shoulder.at, mid, end, frame: aimed(end, mid, turned(chest, rest.thumb)) };
    }
    const elbow = joint(shoulder, [0, -build.upperArm, 0], -bend, 0, s * out * 0.6);
    const wrist = joint(elbow, [0, -build.foreArm, 0]);
    return { from: shoulder.at, mid: elbow.at, end: wrist.at, frame: wrist };
  };
  return {
    build, pose, hips, chest, head, legs: [leg(1, pose.legs[0]), leg(-1, pose.legs[1])],
    arms: [arm(1, pose.arms[0]), arm(-1, pose.arms[1])],
  };
}
