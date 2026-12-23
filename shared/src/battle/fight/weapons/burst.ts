/**
 * Bursting in (plan/combat-v2.md): a dash or a run carries its speed into the strike. The swing's wind-up keeps its
 * floor; only the movement over it changes. A dash strike lunges at the aim when the dash goes toward it, or slides on
 * past and cuts; a running strike is a leaping blow, slower to start and bigger. The same rules for players and
 * enemies (`enemyBurst`).
 */
import type { Entity, World } from "../../../core/ecs.js";
import { FIXED_DT } from "../../../core/time.js";
import { HYBRID } from "../../../weapons/hybrid.js";
import { turnToward, type Vec2 } from "../../../core/math.js";
import { Body, Fighter, Health, type SwingData } from "../../components.js";
import { PLAYER } from "../../player.js";
import { FighterStats, moveSpeed } from "../../stats.js";
import type { ArenaPhysics } from "../physics/arena-physics.js";
import { roomAhead } from "../physics/room.js";

export type BurstKind = "dash" | "run";

/** What a swing carries from the burst it started in: its speed then (m/s) and the way it goes (a unit vector). */
export interface SwingBurst {
  kind: BurstKind;
  /** Sliding on past along its move, rather than lunging along the aim. */
  slide: boolean;
  speed: number;
  x: number;
  z: number;
}

export const BURST = {
  /** Holding the dodge key on after a dash. Speeds at agility 10; the stamina is per second, burden-scaled. */
  run: { speed: 9, accel: 30, staminaPerSec: 12 },
  /**
   * A burst lunges along the aim when it goes this squarely toward it (cos 50°); across it, it slides on along its way;
   * going away from it (past cos 120°: a dodge away from a rush), it springs back along the aim at `turnBackShare` of
   * its speed.
   */
  lungeMinDot: 0.64,
  slideMinDot: -0.5,
  turnBackShare: 0.7,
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
 * the aim when the move goes toward it, slides on along the move across it, and springs back at the aim, slower, from
 * a move away from it. Never slower than a plain swing's lunge.
 */
export function burstOf(kind: BurstKind, speed: number, move: { x: number; z: number }, aim: { x: number; z: number }):
  SwingBurst {
  const dot = move.x * aim.x + move.z * aim.z, slide = dot < BURST.lungeMinDot && dot > BURST.slideMinDot;
  const way = slide ? move : aim, carried = dot <= BURST.slideMinDot ? speed * BURST.turnBackShare : speed;
  return { kind, slide, speed: Math.max(carried, HYBRID.swinging.lungeSpeed), x: way.x, z: way.z };
}

/** Marks a just-started swing as burst: it recovers longer, a running strike's most. */
export function withBurst(swing: SwingData, burst: SwingBurst): void {
  swing.burst = { ...burst };
  const factor = burst.kind === "run" ? BURST.runStrike.recoverFactor : BURST.dashStrike.recoverFactor;
  swing.endAt = swing.liveUntil + Math.round((swing.endAt - swing.liveUntil) * factor);
}

/**
 * A burst's speed (m/s) `share` (0 to 1) of the way through its wind-up, easing into a swing's lunge as it ends. Any
 * brain's, weapon or none: a beast times its own wind-up and calls this.
 */
export function burstSpeedAt(burst: SwingBurst, share: number): number {
  const lunge = HYBRID.swinging.lungeSpeed, hold = burst.kind === "run" ? BURST.leapHoldShare : 0;
  const slowing = share <= hold ? 0 : Math.min(1, (share - hold) / (1 - hold));
  return burst.speed + (lunge - burst.speed) * slowing;
}

/** A burst swing's speed this step of its wind-up (m/s); null past it, or with no burst. */
export function burstSpeed(swing: SwingData): number | null {
  const burst = swing.burst;
  if (!burst || swing.step >= swing.liveAt) return null;
  return burstSpeedAt(burst, swing.step / swing.liveAt);
}

/**
 * A slide brakes once it's alongside the nearest foe (cos of the angle to it under `alongDot`) and plants once past
 * (under `pastDot`), so the cut goes off at its side rather than metres beyond it.
 */
const SLIDE_BRAKE = { withinM: 3.5, alongDot: 0.3, pastDot: -0.2, alongSpeed: HYBRID.swinging.lungeSpeed, pastSpeed: 1 };

function slideCap(world: World, e: Entity, way: Vec2): number {
  const mine = world.require(e, Body).pos, side = world.require(e, Fighter).side;
  let cap = Infinity;
  for (const [o, other, body, health] of world.query(Fighter, Body, Health)) {
    if (o === e || other.side === side || health.hp <= health.floor) continue;
    const x = body.pos.x - mine.x, z = body.pos.z - mine.z, d = Math.hypot(x, z);
    if (d > SLIDE_BRAKE.withinM || d === 0) continue;
    const dot = (x * way.x + z * way.z) / d;
    if (dot < SLIDE_BRAKE.pastDot) cap = Math.min(cap, SLIDE_BRAKE.pastSpeed);
    else if (dot < SLIDE_BRAKE.alongDot) cap = Math.min(cap, SLIDE_BRAKE.alongSpeed);
  }
  return cap;
}

/**
 * Through a burst's wind-up: a slide's cut keeps facing the aim (the lock) as it passes the foe; a lunge turns toward
 * the aim no faster than a live blade does, so it follows a foe that moves without homing in on one that dodges.
 */
export function steerBurst(swing: SwingData, aim: Vec2, dt: number): void {
  const burst = swing.burst;
  if (!burst || swing.step >= swing.liveAt) return;
  if (burst.slide) {
    swing.dir = { x: aim.x, z: aim.z };
    return;
  }
  const yaw = turnToward(Math.atan2(burst.x, burst.z), Math.atan2(aim.x, aim.z),
    HYBRID.swinging.liveTurnRadPerSec * dt);
  burst.x = Math.sin(yaw);
  burst.z = Math.cos(yaw);
}

/** Where and how fast a burst swing carries its wielder this step, stopping short of a foe's body; null when not. */
export function burstCarry(
  physics: ArenaPhysics, world: World, e: Entity, swing: SwingData,
): { x: number; z: number; speed: number } | null {
  const speed = burstSpeed(swing), burst = swing.burst;
  if (speed === null || !burst) return null;
  const way: Vec2 = { x: burst.x, z: burst.z };
  const capped = burst.slide ? Math.min(speed, slideCap(world, e, way)) : speed;
  return { ...way, speed: Math.min(capped, roomAhead(physics, world, e, way, capped * FIXED_DT) / FIXED_DT) };
}

/**
 * An enemy's burst toward `dir` (its facing): a player's dash or run speed, at its own agility. Any brain may call
 * it, with a weapon (pass it to `withBurst`) or without (time a wind-up and move at `burstSpeedAt`).
 */
export function enemyBurst(world: World, e: Entity, kind: BurstKind, dir: { x: number; z: number }): SwingBurst {
  const stats = world.require(e, FighterStats);
  const base = kind === "run" ? BURST.run.speed : dashSpeedAt(PLAYER.dodge.iframeEnd);
  return burstOf(kind, moveSpeed(base, stats), dir, dir);
}
