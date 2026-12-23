/**
 * Hits, checked after each physics step with plain math, not physics triggers. A hit may be blocked first
 * (weapons/defend.ts); whatever isn't stopped lands.
 */
import type { Entity, System, World } from "../../core/ecs.js";
import type { Vec2, Vec3 } from "../../core/math.js";
import { FIXED_DT, toSteps } from "../../core/time.js";
import { STRIKES, strikeOf, type Strike, type Way } from "../../weapons/hybrid.js";
import { damageTotal, scaleDamage, type AttackKind, type Damage, type HitShape } from "../../weapons/weapons.js";
import {
  ActiveHit, Body, Enemy, Fighter, Health, Player, Skilled, Statuses, Wielder,
  type ActiveHitData, type EnemyData, type HealthData, type PlayerData, type SkilledData, type StaminaData, type TeamId,
} from "../components.js";
import { PLAYER } from "../player.js";
import { FighterStats, HP_REGEN_PAUSE_TIME, knockbackTakenFactor } from "../stats.js";
import { applyStatus, modsOf } from "../statuses.js";
import { EMBERS } from "../../soul/inscriptions.js";
import type { MeetFrom } from "../defs.js";
import type { FightContext, FightEvent } from "./context.js";
import { stun } from "./behaviors/common.js";
import { interrupt } from "./skills/skilled.js";
import { hurtPhysical, lifesteal } from "./health.js";
import { defend } from "./weapons/defend.js";
import { meets } from "./weapons/meet.js";
import { parries } from "./weapons/parry.js";
import { endChain, endSwing } from "./weapons/swing.js";
import { dangerous } from "./weapons/danger.js";
import { afterBlow, blowFactor } from "./weapons/wear.js";
import { struckGiant } from "./giant/parts.js";

export const HIT_FLASH_TIME = 0.12;
/** Closer than this, a target counts as in front whatever the angle (centers nearly on top of each other). */
const MIN_ANGLE_CHECK_DIST = 0.3;

export interface HitSpec extends HitShape {
  damage: Damage;
  knockback?: number;
  poiseDamage?: number;
  attack?: AttackKind | null;
  way?: Way | null;
  danger?: boolean;
  meet?: MeetFrom;
}

export function addHit(world: World, e: Entity, dirX: number, dirZ: number, attack: HitSpec): void {
  world.add(e, ActiveHit, {
    dirX, dirZ, range: attack.range, minDot: attack.minDot, damage: attack.damage, knockback: attack.knockback ?? 0,
    poiseDamage: attack.poiseDamage ?? 0, attack: attack.attack ?? null, way: attack.way ?? null, danger: attack.danger ?? false,
    meet: attack.danger ? null : attack.meet ?? null, alreadyHit: new Set(),
  });
}

function inShape(hit: ActiveHitData, from: Vec3, to: Vec3, radius: number): boolean {
  const dx = to.x - from.x, dz = to.z - from.z, dist = Math.hypot(dx, dz);
  if (dist - radius > hit.range) return false;
  return dist <= MIN_ANGLE_CHECK_DIST || (dx * hit.dirX + dz * hit.dirZ) / dist >= hit.minDot;
}

/** Whether something at `from`, looking along `dir`, faces `to` within `minDot` (a cosine). */
export function faces(from: Vec3, dir: Vec2, to: Vec3, minDot: number): boolean {
  const dx = to.x - from.x, dz = to.z - from.z, dist = Math.hypot(dx, dz);
  return dist <= MIN_ANGLE_CHECK_DIST || (dx * dir.x + dz * dir.z) / dist >= minDot;
}

export function knock(body: Vec3, from: Vec3, vel: Vec3, speed: number, along?: Vec2): void {
  const dx = body.x - from.x, dz = body.z - from.z, dist = Math.hypot(dx, dz);
  let x = dist > 0.01 ? dx / dist : (along?.x ?? 0), z = dist > 0.01 ? dz / dist : (along?.z ?? 1);
  if (along) { x = x * 0.5 + along.x * 0.5; z = z * 0.5 + along.z * 0.5; }
  const len = Math.hypot(x, z) || 1;
  Object.assign(vel, { x: (x / len) * speed, y: 0, z: (z / len) * speed });
}

export function knockbackOf(world: World, e: Entity, speed: number): number {
  const enemy = world.get(e, Enemy);
  if (enemy?.armored) return 0;
  const taken = enemy ? enemy.def.knockbackFactor ?? 1 : knockbackTakenFactor(world.require(e, FighterStats));
  return speed * taken * modsOf(world, e).knockbackFactor;
}

/** Ticks the hit timers, then resolves every live hitbox. What each hit did is reported in `events`. */
export function combatSystem(ctx: FightContext): System {
  const { events } = ctx;
  return (world, dt) => {
    for (const [, h] of world.query(Health)) {
      h.invuln = Math.max(0, h.invuln - dt);
      h.hitstun = Math.max(0, h.hitstun - dt);
      h.flash = Math.max(0, h.flash - dt);
    }

    for (const [attacker, hit, attackerBody, attackerFighter] of world.query(ActiveHit, Body, Fighter)) {
      for (const [target, targetHealth, targetBody, targetFighter] of world.query(Health, Body, Fighter)) {
        if (targetFighter.side === attackerFighter.side || targetHealth.hp <= targetHealth.floor) continue;
        if (hit.alreadyHit.has(target)) continue;
        if (dodging(world, target)) continue;
        if (!inShape(hit, attackerBody.pos, targetBody.pos, targetFighter.radius)) continue;
        // Before hurt invulnerability: a blade meeting a blade isn't a hit.
        if (parries(world, events, attacker, hit, target) || meets(world, events, attacker, hit, target)) break;
        if (targetHealth.invuln > 0) continue;

        hit.alreadyHit.add(target);
        if (defend(ctx, attacker, hit, target)) {
          if (!world.has(attacker, ActiveHit)) break;
          continue;
        }
        land(world, events, attacker, hit, target);
      }
    }
  };
}

/** In a dodge's i-frames. */
export function dodging(world: World, e: Entity): boolean {
  const player = world.get(e, Player);
  if (player?.action !== "dodge") return false;
  // The controller has already counted this step into actionTime.
  const step = toSteps(player.actionTime - FIXED_DT);
  return step >= toSteps(PLAYER.dodge.iframeStart) && step < toSteps(PLAYER.dodge.iframeEnd);
}

/** A hit nothing stopped. `at`: where a projectile struck. */
export function land(
  world: World, events: FightEvent[], attacker: Entity, hit: ActiveHitData, target: Entity, at?: Vec3,
): void {
  if (world.has(target, Player)) hitPlayer(world, events, attacker, hit, target, at);
  else hitEnemy(world, events, attacker, hit, target, at);
}

export function spend(stamina: StaminaData, cost: number): void {
  stamina.value = Math.max(0, stamina.value - cost);
  stamina.regenDelay = PLAYER.staminaRegenDelay;
}

const hpShortOf = (world: World, e: Entity, stamina: StaminaData, cost: number): number =>
  Math.max(0, cost - stamina.value) * modsOf(world, e).hpPerStaminaShort;

/** An attack or a dodge: on empty, only if what's short can be paid in HP (Last Breath) without the last of it. */
export function canPayStamina(world: World, e: Entity, stamina: StaminaData, cost: number): boolean {
  if (stamina.value > 0) return true;
  const short = hpShortOf(world, e, stamina, cost);
  return short > 0 && world.require(e, Health).hp > short;
}

export function payStamina(world: World, e: Entity, stamina: StaminaData, cost: number): void {
  const short = hpShortOf(world, e, stamina, cost);
  spend(stamina, cost);
  if (short <= 0) return;
  const health = world.require(e, Health);
  health.hp = Math.max(Math.min(health.hp, 1), health.hp - short);
  health.regenDelay = HP_REGEN_PAUSE_TIME;
}

function burnOnHit(world: World, attacker: Entity, target: Entity, hit: ActiveHitData): void {
  const perSec = modsOf(world, attacker).weaponBurnPerSec, s = world.get(target, Statuses);
  if (hit.attack !== null && perSec > 0 && s) applyStatus(s.on, "burning", EMBERS.burnTime, perSec);
}

export function stagger(world: World, e: Entity, time: number): void {
  endSwing(world, e);
  const player = world.get(e, Player), enemy = world.get(e, Enemy);
  if (player) {
    breakOff(player, world.require(e, Skilled));
    player.action = "stagger";
    world.require(e, Health).hitstun = time;
  } else if (enemy) {
    stun(world, e, enemy, "staggered", time);
  }
}

function hurtBy(
  world: World, events: FightEvent[], attacker: Entity, hit: ActiveHitData, target: Entity, team: TeamId, at?: Vec3,
): void {
  // A danger blow on a broken guard is the one big blow at its own factor, never both multiplied.
  const broken = blowFactor(world, target), blow = dangerous(hit) ? 1 : broken;
  const byType = hurtPhysical(world, target, scaleDamage(hit.damage, modsOf(world, attacker).damageDealtFactor * blow));
  const damage = damageTotal(byType), weapon = hit.attack !== null;
  world.require(target, Health).flash = HIT_FLASH_TIME;
  lifesteal(world, attacker, damage, weapon);
  burnOnHit(world, attacker, target, hit);
  events.push({ type: "hit", by: attacker, target, team, damage, weapon, byType, ...(at && { at }), ...(broken > 1 && { blow: true }) });
  afterBlow(world, target, attacker);
}

function hitPlayer(
  world: World, events: FightEvent[], attacker: Entity, hit: ActiveHitData, target: Entity, at?: Vec3,
): void {
  world.require(target, Health).invuln = PLAYER.hurtInvuln;
  endChain(world.require(target, Wielder));
  hurtBy(world, events, attacker, hit, target, "player", at);
}

function strikeDummy(enemy: EnemyData, health: HealthData, strike: Strike): void {
  if (!enemy.struck.includes(strike)) enemy.struck = [...enemy.struck, strike];
  if (STRIKES.every((s) => enemy.struck.includes(s))) health.hp = 0;
}

export function breakOff(player: PlayerData, skilled: SkilledData): void {
  if (["chant", "write", "bag", "use"].includes(player.action)) player.brokenOff = true;
  player.action = "none";
  interrupt(skilled);
  player.writing = null;
  player.using = null;
}

function hitEnemy(
  world: World, events: FightEvent[], attacker: Entity, hit: ActiveHitData, target: Entity, at?: Vec3,
): void {
  const enemy = world.require(target, Enemy), health = world.require(target, Health);
  if (enemy.def.dummy && hit.attack !== null) strikeDummy(enemy, health, strikeOf(hit.attack, hit.way));
  enemy.poise -= hit.poiseDamage;
  hurtBy(world, events, attacker, hit, target, "enemy", at);
  struckGiant(world, events, attacker, target, at);
}
