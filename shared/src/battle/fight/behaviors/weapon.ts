import type { Entity, System, World } from "../../../core/ecs.js";
import { clamp, turnToward } from "../../../core/math.js";
import { FIXED_DT } from "../../../core/time.js";
import { toSteps } from "../../../core/time.js";
import {
  CHAIN, chainKind, HYBRID, isSwing, lastFeintStep, parryKind, parryWay, SWING_DIRS, WAYS, windupTime, type ChainKind, type Strike,
  type SwingDir, type Way,
} from "../../../weapons/hybrid.js";
import { PACES } from "../../../weapons/pace.js";
import { meleeIn } from "../../../weapons/kinds.js";
import { strengthTimeFactor, type MeleeWeapon } from "../../../weapons/weapons.js";
import { Enemy, Health, WeaponAttack, Wielder, type EnemyData, type SwingData, type WeaponAttackData } from "../../components.js";
import { FighterStats, moveSpeed, type Stats } from "../../stats.js";
import type { FightEvent } from "../context.js";
import type { ArenaPhysics } from "../physics/arena-physics.js";
import { canSwing, carrySpeed, committed, feint as feintSwing, steer } from "../weapons/commit.js";
import { mayDanger, tracks } from "../weapons/danger.js";
import { countHeavies, parriesHeavy } from "./heavy-read.js";
import { inRally } from "../weapons/rally.js";
import { startWaySwing, strengthIn } from "../weapons/swing.js";
import { approachSpeed, STOP_DIST } from "./brain.js";
import { enter, roll } from "./common.js";
import { mayStart } from "./group.js";
import { readString } from "./read.js";
import { burstCarry, steerBurst, burstPower, burstWindup, enemyBurst, withBurst, type BurstKind } from "../weapons/burst.js";
import { chaseBurstNow } from "./burst.js";

/** Starts only when facing the target this squarely (cos of the angle). */
const MIN_FACING_DOT = 0.8;
/** Keeps turning toward the target while winding up, this fast. */
const WINDUP_TURN_RAD_PER_SEC = 2.5;
const SWINGING = new Set(["weaponWindup", "weapon", "weaponRecover"]);
// Its parrying blade goes live this long before the player's: past a clash, inside the window.
const CLASH_STEPS = toSteps(HYBRID.parry.clashTime);
const PARRY_LEAD_STEPS = CLASH_STEPS + 2;

const facing = (enemy: EnemyData) => ({ x: Math.sin(enemy.yaw), z: Math.cos(enemy.yaw) });

function pickWay(enemy: EnemyData, last: Way, from: readonly Way[] = WAYS): Way {
  const others = from.filter((way) => way !== last);
  return others[Math.floor(roll(enemy) * others.length)]!;
}

function windUp(
  world: World, e: Entity, enemy: EnemyData, attack: WeaponAttackData, weapon: MeleeWeapon, chained: boolean,
  parrying: { way: SwingDir; windupTime: number } | null = null, bursting: BurstKind | null = null,
  force: Strike | null = null, danger = false,
): void {
  const last = attack.way, move = danger ? attack.def.danger! : null;
  const way = move?.way ?? parrying?.way
    ?? (force === "stab" ? "stab" : force ? pickWay(enemy, last, SWING_DIRS) : pickWay(enemy, last));
  const strike: Strike = move ? "heavy" : force ?? (way === "stab" ? "stab"
    : !parrying && roll(enemy) < attack.def.heavyShare ? "heavy" : "light");
  attack.way = way;
  attack.feint = !move && !force && strike === "heavy" && roll(enemy) < attack.def.heavyFeintShare;
  const kind = chained && isSwing(way) ? chainKind(last, way) : "opening";
  // A danger swing is never a burst: its wind-up stands still and reads.
  const burst = bursting && !move ? enemyBurst(world, e, bursting, facing(enemy)) : null;
  const windup = burstWindup(parrying?.windupTime ?? paced(world, e, weapon, strike, kind, !chained), burst);
  startWaySwing(world, e, weapon, strike, way, windup, burstPower(burst), facing(enemy));
  if (burst) withBurst(world.require(e, Wielder).swing!, burst);
  if (move) world.require(e, Wielder).swing!.move = move;
  // Not `enter`: that would end the swing.
  const liveAt = world.require(e, Wielder).swing!.liveAt;
  Object.assign(enemy, { state: "weaponWindup", stateTime: 0, duration: liveAt * FIXED_DT });
}

/**
 * Its wind-up (before strength) at the fight's pace. DEV SWITCH ONLY: a pace may hold an opener (a chain's first
 * swing or stab) to a floor of its own, which breaks "enemies swing by the player's math"; it can't ship without the
 * user's OK. At brisk (the game's) and classic there is none.
 */
function paced(
  world: World, e: Entity, weapon: MeleeWeapon, strike: Strike, kind: ChainKind, opener: boolean,
): number {
  const pace = world.require(e, Wielder).pace, windup = windupTime(weapon, strike, kind, pace);
  const floor = PACES[pace].enemyOpenerMinTime;
  if (!opener || floor === null) return windup;
  return Math.max(windup, floor / strengthTimeFactor(weapon, strengthIn(world, e)));
}

const targetSwinging = (world: World, target: Entity | null): boolean =>
  target !== null && (world.get(target, Wielder)?.swing ?? null) !== null;

function swingStarts(world: World, enemy: EnemyData, target: Entity): boolean {
  const swing = world.get(target, Wielder)?.swing;
  return swing?.step === 0 && enemy.sense.dist < enemy.def.attacks.weapon!.triggerDist
    && enemy.sense.facingDot > MIN_FACING_DOT;
}

function parry(
  world: World, e: Entity, enemy: EnemyData, attack: WeaponAttackData, weapon: MeleeWeapon, theirs: SwingData,
  misread: SwingDir | null = null,
): boolean {
  // As far ahead as it can be, but never under the wind-up floor; past a clash, or it can't parry this one.
  const liveFrom = theirs.liveAt - theirs.step;
  const liveIn = Math.max(liveFrom - PARRY_LEAD_STEPS, toSteps(CHAIN.minWindupTime));
  if (!isSwing(theirs.way) || liveFrom - liveIn <= CLASH_STEPS) return false;
  attack.swingsLeft = 0;
  // Unquickened, so its blade goes live at `liveIn` once its strength has quickened it.
  const quick = strengthTimeFactor(weapon, strengthIn(world, e));
  const way = misread ?? parryWay(theirs.way);
  windUp(world, e, enemy, attack, weapon, false, { way, windupTime: liveIn * FIXED_DT / quick });
  return true;
}

/**
 * Worn in a rally (rally.ts), how it meets its target's swing: a parry, now and then the wrong way (a misread), or
 * else its held guard, timed now and then. False: it guards.
 */
function answerRally(
  world: World, e: Entity, enemy: EnemyData, attack: WeaponAttackData, weapon: MeleeWeapon, theirs: SwingData,
): boolean {
  const rally = attack.def.rally!;
  if (!isSwing(theirs.way) || roll(enemy) >= rally.parryChance) {
    attack.perfectBlockRead = roll(enemy) < attack.def.perfectBlockChance;
    return false;
  }
  const wrong = SWING_DIRS.filter((way) => parryKind(way, theirs.way) === null);
  const misread = roll(enemy) < rally.misreadChance ? wrong[Math.floor(roll(enemy) * wrong.length)]! : null;
  return parry(world, e, enemy, attack, weapon, theirs, misread);
}

/** Flows into its own swing after parrying (rally.ts): a stab, a heavy it fakes into a quick light, or a light. */
function rallyBack(world: World, e: Entity, enemy: EnemyData, attack: WeaponAttackData, weapon: MeleeWeapon): void {
  const rally = attack.def.rally!, r = roll(enemy);
  const strike: Strike = r < rally.stabChance ? "stab" : r < rally.stabChance + rally.feintChance ? "heavy" : "light";
  Object.assign(attack, { rallyIn: 0, swingsLeft: 0 });
  // An opening's wind-up, as a player's swing out of a parry: readable from where the parried stands.
  windUp(world, e, enemy, attack, weapon, false, null, null, strike);
  if (strike === "heavy") Object.assign(attack, { feint: true, feintInto: true });
}

/** A broken guard (wear.ts) gets its heavy at once: the one big blow. */
const guardBroken = (world: World, target: Entity | null): boolean =>
  target !== null && (world.get(target, Health)?.guardBroken ?? 0) > 0;

function feint(
  world: World, e: Entity, enemy: EnemyData, attack: WeaponAttackData, events: FightEvent[], weapon: MeleeWeapon | null,
): void {
  feintSwing(world, e, events);
  if (attack.feintInto && weapon) {
    // The rally's mix-up: pulled back, a quick light from another side, at a fresh chain's readable pace.
    for (const chain of Object.values(world.require(e, Wielder).chains)) chain.recoverSteps = 0;
    Object.assign(attack, { feint: false, feintInto: false });
    windUp(world, e, enemy, attack, weapon, false, null, null, "light");
    return;
  }
  enter(world, e, enemy, "approach");
  enemy.stateTime = attack.def.blockReactTime;
  Object.assign(attack, { feint: false, swingsLeft: 0, cooldown: attack.def.cooldown });
}

/**
 * Walking up, or (an agents' pick) while it waits out its cooldown after a chain, stepping back out to where it stops
 * walking up: its swings' carry brings it in close, and it never presses on into the next chain from there.
 */
function walkSpeed(enemy: EnemyData, attack: WeaponAttackData, stats: Stats): number {
  const sense = enemy.sense;
  if (attack.cooldown <= 0 || sense.dist >= STOP_DIST) return approachSpeed(enemy, stats);
  return -moveSpeed(enemy.def.walkSpeed, stats) * Math.max(0, sense.facingDot) * clamp(STOP_DIST - sense.dist, 0, 1);
}

function moveWhileSwinging(
  physics: ArenaPhysics, world: World, e: Entity, enemy: EnemyData, attack: WeaponAttackData, swing: SwingData | null,
  stats: Stats,
): void {
  const move = enemy.move, burst = swing && burstCarry(physics, world, e, swing);
  const carry = swing && carrySpeed(physics, world, e, swing);
  if (burst) Object.assign(move, { dirX: burst.x, dirZ: burst.z, speed: burst.speed, accel: Infinity });
  else if (swing && carry !== null) {
    Object.assign(move, { dirX: swing.dir.x, dirZ: swing.dir.z, speed: carry, accel: Infinity });
  } else move.speed = walkSpeed(enemy, attack, stats) * HYBRID.swinging.moveFactor;
}

export function weaponAttackSystem(events: FightEvent[], physics: ArenaPhysics): System {
  return (world, dt) => {
    for (const [e, attack, enemy, wielder, stats] of world.query(WeaponAttack, Enemy, Wielder, FighterStats)) {
      const def = attack.def, sense = enemy.sense, swing = wielder.swing;
      const weapon = meleeIn(wielder.hands), ready = weapon && canSwing(wielder), target = sense.target;
      attack.cooldown -= dt;
      attack.dangerCooldown -= dt;
      const started = target !== null && swingStarts(world, enemy, target);
      readString(world, enemy, attack, target, started, dt);
      if (started) countHeavies(attack, world.require(target!, Wielder).swing!);
      const theirs = target === null ? null : world.get(target, Wielder)?.swing ?? null;
      if (!theirs || theirs.step === 0) attack.answered = false;
      // Reading a spammer it only blocks (read.ts); otherwise, worn in a rally, it answers as a rally goes.
      const rallying = def.rally !== undefined && !attack.reading && inRally(world, e) && enemy.state === "approach";
      if (rallying && ready && theirs && !attack.answered && attack.rallyIn <= 0 && sense.dist < def.triggerDist) {
        attack.answered = true;
        if (answerRally(world, e, enemy, attack, weapon, theirs)) {
          moveWhileSwinging(physics, world, e, enemy, attack, wielder.swing, stats);
          continue;
        }
      } else if (!rallying && theirs && ready && enemy.state === "approach" && sense.dist < def.triggerDist
        && parriesHeavy(enemy, attack, theirs) && parry(world, e, enemy, attack, weapon, theirs)) {
        // Heavy after heavy, it meets one with its blade (heavy-read.ts).
        moveWhileSwinging(physics, world, e, enemy, attack, wielder.swing, stats);
        continue;
      } else if (started && target !== null && !rallying) {
        attack.perfectBlockRead = roll(enemy) < def.perfectBlockChance;
        const theirs = world.require(target, Wielder).swing!;
        if (ready && !attack.perfectBlockRead && !attack.reading && def.parryChance > 0 && enemy.state === "approach"
          && roll(enemy) < def.parryChance && parry(world, e, enemy, attack, weapon, theirs)) {
          moveWhileSwinging(physics, world, e, enemy, attack, wielder.swing, stats);
          continue;
        }
      }
      switch (enemy.state) {
        case "approach": {
          if (attack.rallyIn > 0) {
            attack.rallyIn -= dt;
            if (attack.rallyIn <= 0 && ready && sense.targetAlive) rallyBack(world, e, enemy, attack, weapon);
            break;
          }
          if (ready && guardBroken(world, target) && sense.dist < def.triggerDist) {
            // The one big blow ends its string: it recovers and waits its cooldown, never chaining on.
            Object.assign(attack, { swingsLeft: 0, riposte: false });
            windUp(world, e, enemy, attack, weapon, false, null, null, "heavy");
            break;
          }
          // Reading a string it holds its guard; its counter waits for a gap in the string, then goes at once.
          if (attack.reading && (!attack.riposte || targetSwinging(world, target))) break;
          if (!ready || !sense.targetAlive || target === null || (attack.cooldown > 0 && !attack.reading)) break;
          if (!mayStart(world, e, enemy)) break;
          // Never in the middle of a rally or a broken guard's blow: those are fought up close (rally.ts).
          const upClose = inRally(world, e) || inRally(world, target) || guardBroken(world, target);
          if (!attack.reading && !upClose && chaseBurstNow(world, enemy, def.burst, target)) {
            attack.swingsLeft = 0;
            windUp(world, e, enemy, attack, weapon, false, null, "run");
            break;
          }
          if (sense.dist >= def.triggerDist || sense.facingDot <= MIN_FACING_DOT) break;
          if (attack.riposte) Object.assign(attack, { riposte: false, swingsLeft: 0 });
          else if (!upClose && mayDanger(world, e, enemy, def.danger, attack.dangerCooldown)) {
            Object.assign(attack, { swingsLeft: 0, dangerCooldown: def.danger!.cooldown });
            windUp(world, e, enemy, attack, weapon, false, null, null, null, true);
            break;
          } else attack.swingsLeft = def.minChain - 1 + Math.floor(roll(enemy) * (def.maxChain - def.minChain + 1));
          windUp(world, e, enemy, attack, weapon, false);
          break;
        }
        case "weaponWindup":
        case "weapon":
          if (swing && attack.feint && swing.step >= lastFeintStep(swing.liveAt)) {
            feint(world, e, enemy, attack, events, weapon);
            break;
          }
          if (swing && swing.step < swing.liveAt) {
            if (tracks(swing)) enemy.yaw = turnToward(enemy.yaw, sense.toYaw, WINDUP_TURN_RAD_PER_SEC * dt);
            swing.dir = facing(enemy);
            steerBurst(swing, swing.dir, dt);
            break;
          }
          if (enemy.state === "weaponWindup") Object.assign(enemy, { state: "weapon", stateTime: 0 });
          if (swing) {
            // A danger blow goes where it was aimed: it doesn't follow a dodge.
            if (!swing.danger) steer(world, e, swing, { x: Math.sin(sense.toYaw), z: Math.cos(sense.toYaw) }, dt);
            enemy.yaw = Math.atan2(swing.dir.x, swing.dir.z);
            if (committed(swing)) break;
          }
          if (weapon && attack.swingsLeft > 0) {
            if (!canSwing(wielder)) break;
            attack.swingsLeft--;
            windUp(world, e, enemy, attack, weapon, true);
          } else {
            // Not `enter`: the blade recovers.
            const recover = swing ? (swing.endAt - swing.step) * FIXED_DT : 0;
            Object.assign(enemy, { state: "weaponRecover", stateTime: 0, duration: recover });
            attack.cooldown = recover + def.cooldown;
          }
          break;
        case "weaponRecover":
          if (enemy.stateTime >= enemy.duration) enter(world, e, enemy, "approach");
          break;
      }
      if (SWINGING.has(enemy.state)) moveWhileSwinging(physics, world, e, enemy, attack, wielder.swing, stats);
      else if (enemy.state === "approach" && sense.targetAlive) enemy.move.speed = walkSpeed(enemy, attack, stats);
    }
  };
}
