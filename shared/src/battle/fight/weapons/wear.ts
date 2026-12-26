/**
 * Wear: what a rally takes out of a fighter (plan/combat-v2.md, "burst, clash, break away"). A player's wear is
 * stamina locked out of the top of their one bar, which refills only up to what's left and fades slowly; an enemy's
 * is its poise, whose regen waits while it's worn. When either runs out the guard breaks: the fighter reels for
 * `breakTime`, the first blow that lands on them is a big one (`blowFactor`) and ends the break, and then they
 * recover with the bar back. Nobody is ever held: the break ends at its time whether a blow came or not.
 */
import type { Entity, System, World } from "../../../core/ecs.js";
import { Enemy, Health, Player, Stamina, WeaponAttack, type HealthData } from "../../components.js";
import { enter } from "../behaviors/common.js";
import { spend, stagger } from "../combat.js";
import type { FightEvent } from "../context.js";

export const WEAR = {
  /** Shares of the bar (a player's stamina max, an enemy's poise). */
  parried: 0.22,
  parrier: 0.05,
  perfectBlocked: 0.065,
  grind: 0.1,
  /** Seconds after the last wear before it starts fading, then this share of the bar a second (half while blocking). */
  fadeDelay: 1,
  fadeShare: 0.1,
  breakTime: 1.2,
  blowFactor: 1.75,
} as const;

const barOf = (world: World, e: Entity): number =>
  world.get(e, Enemy)?.def.poise ?? world.get(e, Stamina)?.max ?? 0;

/** Wears `e` by `share` of its bar; true when its guard broke. */
export function wear(world: World, events: FightEvent[], e: Entity, share: number): boolean {
  const health = world.require(e, Health), enemy = world.get(e, Enemy), stamina = world.get(e, Stamina);
  if (health.guardBroken > 0 || share <= 0) return false;
  const amount = share * barOf(world, e);
  health.wearDelay = WEAR.fadeDelay;
  let broken: boolean;
  if (enemy) {
    enemy.poise -= amount;
    // Held as wear too, so its poise comes back only at wear's slow fade (poiseRegain).
    health.wear = Math.min(enemy.def.poise, health.wear + amount);
    broken = enemy.poise <= 0 && !enemy.armored;
  } else if (stamina && world.has(e, Player)) {
    broken = stamina.value <= amount;
    spend(stamina, amount);
    health.wear = Math.min(stamina.max, health.wear + amount);
  } else return false;
  if (broken) breakGuard(world, events, e);
  return broken;
}

/** The guard gives: it reels with the bar empty until the blow, or `breakTime`, ends it. */
export function breakGuard(world: World, events: FightEvent[], e: Entity): void {
  const health = world.require(e, Health), enemy = world.get(e, Enemy), stamina = world.get(e, Stamina);
  stagger(world, e, WEAR.breakTime);
  health.guardBroken = WEAR.breakTime;
  // Its poise comes back at the end; until then nothing else staggers it again.
  if (enemy) enemy.poise = enemy.def.poise;
  if (stamina && world.has(e, Player)) stamina.value = 0;
  events.push({ type: "guardBreak", target: e });
}

/** Back on its feet with the bar back: wear gone, stamina or poise full. */
export function recover(world: World, e: Entity): void {
  const health = world.require(e, Health), enemy = world.get(e, Enemy), stamina = world.get(e, Stamina);
  Object.assign(health, { guardBroken: 0, wear: 0, wearDelay: 0, hitstun: 0 });
  if (enemy) {
    enemy.poise = enemy.def.poise;
    if (enemy.state === "staggered") enter(world, e, enemy, "approach");
  }
  if (stamina && world.has(e, Player)) stamina.value = stamina.max;
}

/** × a hit's damage on `target`: the big blow on a broken guard. */
export const blowFactor = (world: World, target: Entity): number =>
  (world.get(target, Health)?.guardBroken ?? 0) > 0 ? WEAR.blowFactor : 1;

/**
 * After a hit has landed: the blow ends the break. A foe that dealt it ends its string there and waits out its
 * cooldown before its next swing, so the one big blow is never chained straight into another.
 */
export function afterBlow(world: World, target: Entity, by?: Entity): void {
  if ((world.get(target, Health)?.guardBroken ?? 0) <= 0) return;
  recover(world, target);
  const attack = by === undefined ? undefined : world.get(by, WeaponAttack);
  if (attack) {
    Object.assign(attack, { swingsLeft: 0, riposte: false, rallyIn: 0, feintInto: false });
    attack.cooldown = Math.max(attack.cooldown, attack.def.cooldown);
  }
}

/**
 * An enemy's poise regained this step: its own regen, but while worn (a rally, a met attack) no faster than wear
 * fades, so backing off is a breather, not a reset; the wear held shrinks as it comes back.
 */
export function poiseRegain(health: HealthData, poise: number, regenPerSec: number, dt: number): number {
  if (health.wear <= 0) return regenPerSec * dt;
  const back = Math.min(regenPerSec, WEAR.fadeShare * poise) * dt;
  health.wear = Math.max(0, health.wear - back);
  return back;
}

/** The bar's top a player's stamina may refill to. */
export const staminaCap = (health: HealthData, max: number): number => Math.max(0, max - health.wear);

/** Breaks run out, a player's wear fades. Runs before the controllers, which refill stamina up to `staminaCap`. */
export function wearSystem(): System {
  return (world, dt) => {
    for (const [e, health] of world.query(Health)) {
      health.replyHold = Math.max(0, health.replyHold - dt);
      if (health.guardBroken > 0) {
        health.guardBroken -= dt;
        if (health.guardBroken <= 0) recover(world, e);
        continue;
      }
      if (health.wearDelay > 0) {
        health.wearDelay = Math.max(0, health.wearDelay - dt);
        continue;
      }
      // An enemy's wear fades with its poise (poiseRegain), even one with stamina for its skills.
      if (health.wear <= 0 || world.has(e, Enemy)) continue;
      const stamina = world.get(e, Stamina), blocking = world.get(e, Player)?.action === "block";
      const fade = WEAR.fadeShare * (stamina?.max ?? 0) * (blocking ? 0.5 : 1) * dt;
      health.wear = Math.max(0, health.wear - fade);
    }
  };
}
