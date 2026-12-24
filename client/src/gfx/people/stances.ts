/** How each person stands when they aren't going anywhere: a body with its weight on one leg and something to do with its hands. */
import type { Arm, Leg, Load, Pose } from "./pose.js";
import type { V3 } from "./space.js";

export interface Stance {
  shift: number;
  tilt: number;
  lean?: number;
  chestTurn?: number;
  /** [left, right]. */
  legs: readonly [Leg, Leg];
  arms: readonly [Arm, Arm];
}

const foot = (footZ: number, out: number, wide = 0): Leg => ({ footZ, footY: 0, toe: 0, out, wide });
const hangs = (swing: number, out: number, bend: number): Arm => ({ swing, out, bend });
const rests = (hand: V3, elbow: V3, thumb: V3 = [0, 1, 0.4]): Arm => ({ ...hangs(0, 0.24, 0.3), rest: { hand, elbow, thumb } });

export const STANCES = {
  /** The player: easy and ready to go, a fist on one hip. */
  wanderer: {
    shift: -1.1, tilt: 0.09, legs: [foot(2.4, 0.5, 1.8), foot(-1, 0.16)],
    arms: [rests([8, 4.6, 1.8], [1, 0.1, -0.7], [0, 0.3, 1]), hangs(0.12, 0.3, 0.6)],
  },
  /** Hollis: settled, one hand on the strap across his chest and the other at his belt. */
  hollis: {
    shift: 0.9, tilt: -0.07, legs: [foot(-0.8, 0.2), foot(2, 0.42, 1.4)],
    arms: [rests([2.6, 11, 7.2], [1, -0.8, -0.2]), rests([-5, 4.8, 7], [-1, -0.2, -0.4], [0.6, 0.6, 0])],
  },
  /** Aldric: upright, a scroll held to his chest, the other hand open to whoever's coming. */
  aldric: {
    shift: -0.7, tilt: 0.05, legs: [foot(2.2, 0.55, 0.8), foot(-1, 0.3)],
    arms: [rests([4.6, 8.6, 7.4], [1, -0.9, 0]), rests([-13.4, 5.6, 6.4], [-0.3, -1, -0.6], [-0.6, 0.8, 0])],
  },
  /** Bram: feet apart, arms folded, waiting for you to get it right. */
  bram: {
    shift: 0.5, tilt: -0.04, legs: [foot(-0.4, 0.36, 1.5), foot(1, 0.4, 1.7)],
    arms: [rests([-4.6, 10.6, 7], [0.8, -1, 0.3]), rests([4.8, 9, 8.2], [-0.8, -1, 0.3])],
  },
  /** The Kobold: low and sideways on, its blade up between you and it. */
  kobold: {
    shift: 0, tilt: 0, lean: 0.12, chestTurn: 0.24, legs: [foot(-4.4, 0.4, 1.2), foot(3.4, 0.3, 1)],
    arms: [hangs(0.55, 0.5, 1.5), hangs(0.55, 0.42, 0.9)],
  },
} as const satisfies Record<string, Stance>;

/** Standing their own way; an arm holding gear is left to hold it. */
export function standingAs(pose: Pose, { arms, ...stance }: Stance, loads: readonly [Load, Load]): Pose {
  return { ...pose, ...stance, arms: [loads[0] ? pose.arms[0] : arms[0], loads[1] ? pose.arms[1] : arms[1]] };
}
