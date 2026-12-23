/**
 * Danger moves: blows no block, perfect block or parry stops, only a dodge's i-frames or being out of reach. A swing's
 * is a heavy held drawn back until charged; a beast's is a rush done as one (behaviors/charge.ts). A big wind-up, and
 * a big opening on a miss: the move's data (defs.ts DangerMove), so a boss's can leave a smaller opening and hit harder.
 */
import type { Entity, World } from "../../../core/ecs.js";
import { FIXED_DT, toSteps } from "../../../core/time.js";
import { scaleDamage } from "../../../weapons/weapons.js";
import {
  ActiveHit, ChargeAttack, Enemy, Health, Player, Wielder, type ChargeAttackData, type ActiveHitData, type EnemyData,
  type SwingData,
} from "../../components.js";
import type { ChargedSwing, DangerUse } from "../../defs.js";
import { PlayerInput } from "../../input.js";
import { roll } from "../behaviors/common.js";

/**
 * Everyone's, with every melee weapon: hold a heavy past its draw. A shortsword's lands about 1.2 s after the press;
 * let go before it's charged, it's the normal heavy.
 */
export const CHARGED_HEAVY: ChargedSwing = {
  chargeTime: 0.35, holdTime: 0.5, damageFactor: 1.8, poiseFactor: 1.8, missOpenTime: 0.75,
};

/** A danger blow is live no longer than this, so one well-timed dodge clears it. */
export const DANGER_LIVE_TIME = 0.2;

export const dangerous = (hit: ActiveHitData | SwingData | null | undefined): boolean => hit?.danger === true;

/** The step a charging swing holds at: the last of its draw, so its drive (driveAt) starts only once it goes on. */
export const holdStep = (swing: SwingData): number => swing.driveAt - 1;

/** Charging: a swing with a move, held drawn back. */
export const charging = (swing: SwingData): boolean => swing.move !== null && swing.charge > 0
  && swing.step === holdStep(swing);

/**
 * Whether the swing holds drawn back this step instead of going on (the weapon system's call, before its step).
 * A player's holds while the heavy's key is down, up to the move's longest hold; an enemy's until it's charged, then
 * goes at once (no delayed release).
 */
export function holdsCharge(world: World, e: Entity, swing: SwingData): boolean {
  const move = swing.move;
  if (!move || swing.step !== holdStep(swing)) return false;
  const need = toSteps(move.chargeTime), player = world.has(e, Player);
  const want = player ? world.get(e, PlayerInput)?.heavyHeld === true : swing.charge < need;
  if (!want || swing.charge >= need + (player ? toSteps(move.holdTime) : 0)) return false;
  swing.charge++;
  const wielder = world.require(e, Wielder);
  if (wielder.comboTime > 0) wielder.comboTime += FIXED_DT;
  if (swing.charge === need) charged(swing, move);
  return true;
}

function charged(swing: SwingData, move: ChargedSwing): void {
  swing.danger = true;
  swing.damage = scaleDamage(swing.damage, move.damageFactor);
  swing.poiseDamage *= move.poiseFactor;
  swing.liveUntil = Math.min(swing.liveUntil, swing.liveAt + toSteps(DANGER_LIVE_TIME));
}

/** Extra steps a missed swing stays open: its danger move's. */
export const missOpenSteps = (swing: SwingData): number =>
  swing.danger && swing.move ? toSteps(swing.move.missOpenTime) : 0;

/** A danger rush that hit no one is open this much longer as it pulls up. */
export function rushMissOpen(world: World, e: Entity, rush: ChargeAttackData): number {
  return rush.danger && (world.get(e, ActiveHit)?.alreadyHit.size ?? 0) === 0 ? rush.def.danger!.missOpenTime : 0;
}

/** An enemy's danger swing stops turning once charged: through its drive, so a dodge sideways gets out of its way. */
export const tracks = (swing: SwingData): boolean => !(swing.move !== null && swing.step >= holdStep(swing));

/** A foe's danger move under way in this fight: a planned or charged swing, or a danger rush. */
function underway(world: World, except: Entity): boolean {
  for (const [e, , wielder] of world.query(Enemy, Wielder)) {
    if (e !== except && wielder.swing?.move) return true;
  }
  for (const [e, rush, enemy] of world.query(ChargeAttack, Enemy)) {
    if (e !== except && rush.danger && enemy.state.startsWith("charge")) return true;
  }
  return false;
}

/** A target staggered or reeling gets no danger move as an answer. */
function stuck(world: World, target: Entity): boolean {
  const player = world.get(target, Player), health = world.get(target, Health);
  return player?.action === "stagger" || (health?.hitstun ?? 0) > 0
    || world.get(target, Enemy)?.state === "staggered";
}

/**
 * Whether an enemy uses its danger move at this chance, by its use's share; rolls only when it may. `cooldownLeft`:
 * its own danger cooldown.
 */
export function mayDanger(
  world: World, e: Entity, enemy: EnemyData, use: DangerUse | undefined, cooldownLeft: number,
): boolean {
  const target = enemy.sense.target;
  if (!use || cooldownLeft > 0 || target === null || stuck(world, target) || underway(world, e)) return false;
  return roll(enemy) < use.chance;
}
