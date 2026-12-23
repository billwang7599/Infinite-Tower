/**
 * approach (circling) ─▶ pounceWindup ─▶ pounce ─▶ pounceRecover ─▶ pounceHop ─▶ approach
 *
 * Its answer to a masher (`wary`, wary.ts): wary of a string of swings, it doesn't stand in them. It springs back out
 * of reach (a longer, quicker hop) at once in its recovery, and from a swing under way while circling within reach, and it
 * leaps again as soon as it's clear of the blade: hop back, then leap. A player who doesn't string swings (or guards) gets the whole recovery to punish.
 */
import type { Entity, System, World } from "../../../core/ecs.js";
import { clamp, turnToward, type Vec2, type Vec3 } from "../../../core/math.js";
import { ActiveHit, Body, Enemy, PounceAttack, Wielder, type EnemyData, type PounceAttackData } from "../../components.js";
import { FighterStats, moveSpeed } from "../../stats.js";
import type { FightContext } from "../context.js";
import { addHitAhead, enter, roll } from "./common.js";
import { mayStart } from "./group.js";
import { actsOnIt, watchString } from "./wary.js";

const MIN_FACING_DOT = 0.9;
const WINDUP_TURN_RAD_PER_SEC = 5;
// Off its distance by this much (m) or more, it closes in or backs off at full walking speed.
const CIRCLE_BAND_M = 1;
const LEAP_ACCEL = 120;
const RECOVER_ACCEL = 30;
const HOP_ACCEL = 90;
/** Room (m) it wants behind it to hop back; less, and it hops off along the wall. */
const WALL_ROOM_M = 2;
/** Wary, it springs back this much faster and longer, and leaps only from beyond a blade's reach (m). */
const WARY_HOP_FACTOR = 1.5;
const WARY_HOP_ACCEL_FACTOR = 3;
const WARY_LEAP_FROM_M = 3.5;
/** Wary, it leaps only from this near (m), so the leap reaches. */
const WARY_LEAP_TO_M = 5;
/** A pause in a string counts only while it's this near (m): circling off out of reach, it remembers the string. */
const WARY_NEAR_M = 3.5;

export function circleAgain(pounce: PounceAttackData, enemy: EnemyData, least: number): void {
  pounce.cooldown = least + roll(enemy) * pounce.def.cooldownSpread;
  pounce.side = roll(enemy) < 0.5 ? 1 : -1;
}

export function pounceAttackSystem(ctx: Pick<FightContext, "arena">): System {
  return (world, dt) => {
    for (const [e, pounce, enemy, stats, body] of world.query(PounceAttack, Enemy, FighterStats, Body)) {
      const def = pounce.def, sense = enemy.sense, move = enemy.move;
      const away = () => hopAway(body.pos, sense.toYaw, ctx.arena.radius - enemy.def.radius - WALL_ROOM_M, pounce.side);
      if (def.wary) watchString(world, enemy, pounce, def.wary, WARY_NEAR_M, dt);
      switch (enemy.state) {
        case "approach": {
          if (!sense.targetAlive) break;
          pounce.cooldown -= dt;
          const toX = Math.sin(sense.toYaw), toZ = Math.cos(sense.toYaw);
          const inward = clamp((sense.dist - def.circleM) / CIRCLE_BAND_M, -1, 1) * moveSpeed(enemy.def.walkSpeed, stats);
          const round = moveSpeed(def.circleSpeed, stats) * pounce.side;
          const vx = toX * inward + toZ * round, vz = toZ * inward - toX * round, speed = Math.hypot(vx, vz);
          if (speed > 0) Object.assign(move, { dirX: vx / speed, dirZ: vz / speed, speed });
          const clear = pounce.wary < 0 || sense.dist > WARY_LEAP_FROM_M;
          const reaches = pounce.wary < 0 || sense.dist < WARY_LEAP_TO_M;
          if (!clear && springsBack(world, pounce, sense.target, false)) {
            enter(world, e, enemy, "pounceHop");
            pounce.dir = away();
            break;
          }
          if (pounce.cooldown <= 0 && clear && reaches && sense.dist < def.leapFromM && sense.facingDot > MIN_FACING_DOT
            && mayStart(world, e, enemy)) {
            enter(world, e, enemy, "pounceWindup");
            enemy.armored = true;
          }
          break;
        }
        case "pounceWindup":
          enemy.armored = true;
          if (enemy.stateTime < def.windup - def.lockAt) {
            enemy.yaw = turnToward(enemy.yaw, sense.toYaw, WINDUP_TURN_RAD_PER_SEC * dt);
          }
          if (enemy.stateTime >= def.windup) {
            enter(world, e, enemy, "pounce");
            pounce.dir = { x: Math.sin(enemy.yaw), z: Math.cos(enemy.yaw) };
            addHitAhead(world, e, enemy, def);
          }
          break;
        case "pounce":
          enemy.armored = true;
          Object.assign(move, {
            dirX: pounce.dir.x, dirZ: pounce.dir.z, speed: def.speed, accel: LEAP_ACCEL, stopShort: true,
          });
          if (enemy.stateTime >= def.active) {
            const met = (world.get(e, ActiveHit)?.alreadyHit.size ?? 0) > 0;
            enter(world, e, enemy, "pounceRecover", met ? def.recover : def.missRecover);
          }
          break;
        case "pounceRecover":
          move.accel = RECOVER_ACCEL; move.stopShort = true;
          if (enemy.stateTime >= enemy.duration || springsBack(world, pounce, sense.target, true)) {
            enter(world, e, enemy, "pounceHop");
            pounce.dir = away();
          }
          break;
        case "pounceHop":
          Object.assign(move, {
            dirX: pounce.dir.x, dirZ: pounce.dir.z, speed: def.hopSpeed * (pounce.wary >= 0 ? WARY_HOP_FACTOR : 1),
            accel: HOP_ACCEL * (pounce.wary >= 0 ? WARY_HOP_ACCEL_FACTOR : 1),
          });
          if (enemy.stateTime >= def.hopTime * (pounce.wary >= 0 ? WARY_HOP_FACTOR : 1)) {
            enter(world, e, enemy, "approach");
            circleAgain(pounce, enemy, def.cooldown);
            // Wary, it leaps again as soon as it's facing its target.
            if (pounce.wary >= 0) pounce.cooldown = 0;
          }
          break;
      }
    }
  };
}

/**
 * Wary long enough (its reaction time), it won't stay in front of a masher: in its recovery it springs back at once,
 * and circling within reach it springs back from a swing under way.
 */
function springsBack(world: World, pounce: PounceAttackData, target: Entity | null, recovering: boolean): boolean {
  if (!pounce.def.wary || !actsOnIt(pounce, pounce.def.wary)) return false;
  return recovering || (target !== null && (world.get(target, Wielder)?.swing ?? null) !== null);
}

/**
 * Straight back from its target, or, with the arena's wall behind it, off along the wall on its circling side, so a
 * wolf backed against the wall doesn't hop into it.
 */
function hopAway(at: Vec3, toYaw: number, roomM: number, side: number): Vec2 {
  const back = { x: -Math.sin(toYaw), z: -Math.cos(toYaw) };
  if (Math.hypot(at.x + back.x * WALL_ROOM_M, at.z + back.z * WALL_ROOM_M) < roomM) return back;
  const along = { x: -back.z * side, z: back.x * side };
  return Math.hypot(at.x + along.x * WALL_ROOM_M, at.z + along.z * WALL_ROOM_M) < roomM ? along : { x: -along.x, z: -along.z };
}
