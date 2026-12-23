/**
 * Sword pace presets: a DEV-ONLY switch (cheats on) for trying faster swings side by side. "current" is the game as
 * it is and the only pace a fight can have without cheats; choosing another for real is the user's call.
 * Each preset multiplies a weapon's table times and costs before the strength factor and the wind-up floor, which
 * still come last (hybrid.ts). Beasts with their own timings (wolf, boar, Lurker) never change, nor do dodges,
 * blocks, parry windows, damage or hit-stop. The numbers are research/pace-and-3d-report.md's section 1.6.
 */
export const PACE_NAMES = ["current", "brisk", "front-loaded", "snappy"] as const;
export type PaceName = (typeof PACE_NAMES)[number];

export interface Pace {
  /** × every strike's wind-up. */
  windupFactor: number;
  /** × every strike's recovery, and the whiff and feint recoveries. */
  recoverFactor: number;
  /** × the three non-opening chain shares, each capped at `MAX_CHAIN_SHARE`. */
  chainFactor: number;
  /** × every strike's stamina cost. */
  costFactor: number;
  /**
   * An enemy's opening wind-up (after strength) is never shorter than this, in s; null: no extra floor.
   * NOT SHIPPABLE as is: it breaks the standing rule that enemies swing by the player's math, so it lives only in
   * this dev switch until the user decides (plan/agent-picks.md).
   */
  enemyOpenerMinTime: number | null;
}

export const PACES: Record<PaceName, Pace> = {
  current: { windupFactor: 1, recoverFactor: 1, chainFactor: 1, costFactor: 1, enemyOpenerMinTime: null },
  brisk: { windupFactor: 0.8, recoverFactor: 1, chainFactor: 1, costFactor: 0.9, enemyOpenerMinTime: null },
  "front-loaded": {
    windupFactor: 0.7, recoverFactor: 1.5, chainFactor: 1.05, costFactor: 0.9, enemyOpenerMinTime: 0.5,
  },
  snappy: { windupFactor: 0.65, recoverFactor: 0.85, chainFactor: 1.1, costFactor: 0.8, enemyOpenerMinTime: 0.5 },
};

export const DEFAULT_PACE: PaceName = "current";
export const MAX_CHAIN_SHARE = 1.2;

export const isPaceName = (value: unknown): value is PaceName => PACE_NAMES.includes(value as PaceName);
