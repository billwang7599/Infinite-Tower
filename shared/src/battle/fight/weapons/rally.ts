/**
 * The rally (plan/combat-v2.md, "burst, clash, break away"): a swing met from the right direction is deflected and
 * the parrier flows straight into a swing of its own, which the parried, free again in a beat, can parry back.
 * Every parry wears both (wear.ts), the parried far more, so a rally always ends: in a broken guard, a misread hit
 * or someone backing out. Two heavies meeting grind blade on blade for a split second, then both slide back a step.
 */
import type { Entity, System, World } from "../../../core/ecs.js";
import { clamp } from "../../../core/math.js";
import { FIXED_DT } from "../../../core/time.js";
import { parryKind, type ParryKind, type Way } from "../../../weapons/hybrid.js";
import { Body, Enemy, Fighter, Health, Player, WeaponAttack, Wielder, type SwingData } from "../../components.js";
import { stagger } from "../combat.js";
import type { FightEvent } from "../context.js";
import { facingOf } from "./defend.js";
import { endChain, endSwing } from "./swing.js";
import { wear, WEAR } from "./wear.js";

export const RALLY = {
  /** The parried's recoil, × the blades' weight ratio within its bounds: short, so it can answer the swing to come. */
  recoilTime: 0.16, minRatio: 0.5, maxRatio: 1.5,
  /** × the parried's wear by the weight ratio, within these; a partial parry (off by one way) wears this share. */
  minWearRatio: 0.75, maxWearRatio: 1.5, partialWear: 0.6,
  grindTime: 0.2,
  /**
   * After parrying, its reply goes live no sooner than this: the parried, free after its recoil, can meet it with a
   * swing at the floor, pressed on reaction to the reply's first frames (0.25 s), its blade live just before.
   */
  replyTime: 0.75,
  /** Seconds and m/s of the slide apart after a grind: about a metre each. */
  slideTime: 0.3, slideSpeed: 6.5,
} as const;

export const rallyRecoilTime = (weightRatio: number): number =>
  RALLY.recoilTime * clamp(weightRatio, RALLY.minRatio, RALLY.maxRatio);

/** Worn recently: still in a rally, or just out of one. An enemy brain's hook. */
export const inRally = (world: World, e: Entity): boolean => (world.get(e, Health)?.wearDelay ?? 0) > 0;

/** `parrier` met `parried`'s swing from the right direction. `ratio`: the parrier's blade weight over the other's. */
export function deflect(
  world: World, events: FightEvent[], parrier: Entity, parried: Entity, kind: ParryKind, ratio: number,
): void {
  // Its chain is kept: it answers at a chain's pace, as the parrier swings on at one.
  stagger(world, parried, rallyRecoilTime(ratio));
  const share = WEAR.parried * (kind === "full" ? 1 : RALLY.partialWear)
    * clamp(ratio, RALLY.minWearRatio, RALLY.maxWearRatio);
  wear(world, events, parried, share);
  const attack = world.get(parrier, WeaponAttack), enemy = world.get(parrier, Enemy);
  if (enemy && attack) {
    // Its own swing ends; the brain flows into the next (weapon.ts, rallyBack).
    endSwing(world, parrier);
    Object.assign(attack, { riposte: false, swingsLeft: 0, rallyIn: attack.def.rally ? Math.max(attack.def.rally.beatTime, FIXED_DT) : 0 });
    if (!attack.def.rally) Object.assign(attack, { riposte: true });
    if (enemy.state !== "staggered") Object.assign(enemy, { state: "approach", stateTime: 0, duration: 0 });
  } else endSwing(world, parrier);
  wear(world, events, parrier, WEAR.parrier);
  world.require(parrier, Health).replyHold = RALLY.replyTime;
  events.push({ type: "parry", by: parrier, target: parried, clash: false });
}

/**
 * In a rally, a swing that meets a foe's swing still winding up at it (from the way that parries it) is quick: its
 * wind-up is the floor. Returns the wind-up to start `way` with.
 */
export function meetingWindup(world: World, e: Entity, way: Way, windup: number): number {
  if (!inRally(world, e)) return windup;
  const side = world.require(e, Fighter).side;
  for (const [foe, wielder, fighter] of world.query(Wielder, Fighter)) {
    const theirs = wielder.swing;
    if (foe === e || fighter.side === side || !theirs || theirs.step >= theirs.liveAt) continue;
    if (parryKind(way, theirs.way)) return 0;
  }
  return windup;
}

/** A reply started too soon after parrying waits, its whole swing pushed back: the wind-up only grows. */
export function holdReply(world: World, e: Entity, swing: SwingData): void {
  const hold = Math.round((world.get(e, Health)?.replyHold ?? 0) / FIXED_DT) - swing.liveAt;
  if (hold <= 0) return;
  swing.driveAt += hold;
  swing.liveAt += hold;
  swing.liveUntil += hold;
  swing.endAt += hold;
}

/** Two heavies live together: both lock blades, worn alike, then slide apart. */
export function grind(world: World, events: FightEvent[], a: Entity, b: Entity): void {
  for (const e of [a, b]) {
    const wielder = world.get(e, Wielder);
    if (wielder) endChain(wielder);
    stagger(world, e, RALLY.grindTime + RALLY.slideTime);
    world.require(e, Health).grind = RALLY.grindTime;
    Object.assign(world.require(e, Body).vel, { x: 0, z: 0 });
  }
  for (const e of [a, b]) wear(world, events, e, WEAR.grind);
  events.push({ type: "parry", by: b, target: a, clash: true, grind: true });
}

/** Grinds run out into the slide back, each the way it faces from. */
export function grindSystem(): System {
  return (world, dt) => {
    for (const [e, health, body] of world.query(Health, Body)) {
      if (health.grind <= 0) continue;
      health.grind = Math.max(0, health.grind - dt);
      if (health.grind > 0) continue;
      if (!world.has(e, Player) && !world.has(e, Enemy)) continue;
      const facing = facingOf(world, e);
      Object.assign(body.vel, { x: -facing.x * RALLY.slideSpeed, z: -facing.z * RALLY.slideSpeed });
    }
  };
}
