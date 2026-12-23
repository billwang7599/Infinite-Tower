/**
 * Bursting in (plan/combat-v2.md): a dash or a run carries its speed into the strike. The swing's wind-up keeps its
 * floor; only the movement over it changes. A dash strike lunges at the aim when the dash goes toward it, or slides on
 * past and cuts; a running strike is a leaping blow, slower to start and bigger. The same rules for players and
 * enemies (`enemyBurst`).
 */
import type { Entity, World } from "../../../core/ecs.js";
import { FIXED_DT } from "../../../core/time.js";
import { HYBRID } from "../../../weapons/hybrid.js";
import type { SwingData } from "../../components.js";
import { PLAYER } from "../../player.js";
import { FighterStats, moveSpeed } from "../../stats.js";
import type { ArenaPhysics } from "../physics/arena-physics.js";
import { roomAhead } from "../physics/room.js";

export type BurstKind = "dash" | "run";

/** What a swing carries from the burst it started in: its speed then (m/s) and the way it goes (a unit vector). */
export interface SwingBurst {
  kind: BurstKind;
  speed: number;
  x: number;
  z: number;
}

export const BURST = {
  /** Holding the dodge key on after a dash. Speeds at agility 10; the stamina is per second, burden-scaled. */
  run: { speed: 9, accel: 30, staminaPerSec: 12 },
  /** A burst lunges along the aim when it goes this squarely toward it (cos 50°); else it slides on along its way. */
  lungeMinDot: 0.64,
  /**
   * A running strike, against the same strike from a standstill: slower to start (never under `minWindupTime`, before
   * strength), harder, longer to recover; it breaks no more poise than standing.
   */
  runStrike: { windupFactor: 1.15, minWindupTime: 0.7, powerFactor: 1.3, recoverFactor: 1.3, costFactor: 1.3 },
  /** A dash strike recovers a little longer than standing: blocked, the dasher is slightly worse off. */
  dashStrike: { recoverFactor: 1.3 },
  /** The share of a running strike's wind-up its leap keeps the run's speed, before slowing into the blow. */
  leapHoldShare: 0.6,
} as const;

/** A dash's speed (m/s, before agility) `time` seconds in. */
export function dashSpeedAt(time: number): number {
  const dodge = PLAYER.dodge, progress = Math.min(1, time / dodge.duration);
  return dodge.speed + (dodge.endSpeed - dodge.speed) * progress * progress;
}

export const burstWindup = (windup: number, burst: SwingBurst | null): number =>
  burst?.kind === "run"
    ? Math.max(BURST.runStrike.minWindupTime, windup * BURST.runStrike.windupFactor) : windup;
export const burstPower = (burst: SwingBurst | null): number =>
  burst?.kind === "run" ? BURST.runStrike.powerFactor : 1;
export const burstCostFactor = (kind: BurstKind | null): number => kind === "run" ? BURST.runStrike.costFactor : 1;

/**
 * The burst a strike starts with, moving at `speed` along `move` (a unit vector) and aimed along `aim`: it lunges at
 * the aim when the move goes toward it, else it slides on along the move. Never slower than a plain swing's lunge.
 */
export function burstOf(kind: BurstKind, speed: number, move: { x: number; z: number }, aim: { x: number; z: number }):
  SwingBurst {
  const lunge = move.x * aim.x + move.z * aim.z >= BURST.lungeMinDot, way = lunge ? aim : move;
  return { kind, speed: Math.max(speed, HYBRID.swinging.lungeSpeed), x: way.x, z: way.z };
}

/** Marks a just-started swing as burst: it recovers longer, a running strike's most. */
export function withBurst(swing: SwingData, burst: SwingBurst): void {
  swing.burst = { ...burst };
  const factor = burst.kind === "run" ? BURST.runStrike.recoverFactor : BURST.dashStrike.recoverFactor;
  swing.endAt = swing.liveUntil + Math.round((swing.endAt - swing.liveUntil) * factor);
}

/** A burst swing's speed this step of its wind-up (m/s), easing into the lunge's as the blade goes live. */
export function burstSpeed(swing: SwingData): number | null {
  const burst = swing.burst;
  if (!burst || swing.step >= swing.liveAt) return null;
  const lunge = HYBRID.swinging.lungeSpeed, share = swing.step / swing.liveAt;
  const hold = burst.kind === "run" ? BURST.leapHoldShare : 0;
  const slowing = share <= hold ? 0 : (share - hold) / (1 - hold);
  return burst.speed + (lunge - burst.speed) * slowing;
}

/** Where and how fast a burst swing carries its wielder this step, stopping short of a foe's body; null when not. */
export function burstCarry(
  physics: ArenaPhysics, world: World, e: Entity, swing: SwingData,
): { x: number; z: number; speed: number } | null {
  const speed = burstSpeed(swing), burst = swing.burst;
  if (speed === null || !burst) return null;
  const way = { x: burst.x, z: burst.z };
  return { ...way, speed: Math.min(speed, roomAhead(physics, world, e, way, speed * FIXED_DT) / FIXED_DT) };
}

/** An enemy's burst toward `dir` (its facing): a player's dash or run speed, at its own agility. */
export function enemyBurst(world: World, e: Entity, kind: BurstKind, dir: { x: number; z: number }): SwingBurst {
  const stats = world.require(e, FighterStats);
  const base = kind === "run" ? BURST.run.speed : dashSpeedAt(PLAYER.dodge.iframeEnd);
  return burstOf(kind, moveSpeed(base, stats), dir, dir);
}
