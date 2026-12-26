/**
 * Lunge attack: up close and facing the target, drop the head (wind-up), lunge with a sweeping hit.
 *
 *   approach ─▶ lungeWindup ─▶ lunge ─▶ lungeRecover ─▶ approach
 *
 * Its answer to a masher (`bristle`, wary.ts): once wary of a string of swings it bristles, and lunges as soon as it's
 * in reach, whatever its cooldown. Bristled, it can't be staggered, and cuts at its front glance off its tusks
 * as off a perfect block (defend.ts) once it has been wary its reaction time; and it backs off out of reach as it recovers. It stays bristled while the string
 * lasts; a pause ends it; a stagger only holds it off.
 */
import type { System } from "../../../core/ecs.js";
import { turnToward } from "../../../core/math.js";
import { Enemy, LungeAttack } from "../../components.js";
import { addHitAhead, enter } from "./common.js";
import { mayStart } from "./group.js";
import { actsOnIt, watchString } from "./wary.js";

/** Starts only when facing the target this squarely (cos of the angle). */
const MIN_FACING_DOT = 0.8;
/** Still turns toward the target during the wind-up, this fast. */
const WINDUP_TURN_RAD_PER_SEC = 1.5;
/** Velocity change per second while lunging. */
const LUNGE_ACCEL = 80;
/** It watches a string of swings from this much beyond its lunge's reach. */
const BRISTLE_NEAR_M = 1;
/** Bristled, it backs off this fast for this long at the start of its recovery. */
const BACK_OFF_SPEED = 8;
const BACK_OFF_TIME = 0.45;
const BACK_OFF_ACCEL = 60;

export function lungeAttackSystem(): System {
  return (world, dt) => {
    for (const [e, lunge, enemy] of world.query(LungeAttack, Enemy)) {
      const def = lunge.def, sense = enemy.sense, move = enemy.move;
      lunge.cooldown -= dt;
      if (def.bristle) {
        watchString(world, enemy, lunge, def.bristle, def.triggerDist + BRISTLE_NEAR_M, dt);
        if (lunge.wary >= 0) {
          enemy.armored = true;
          lunge.cooldown = Math.min(lunge.cooldown, 0);
        }
      }
      switch (enemy.state) {
        case "approach":
          const inReach = sense.dist < def.triggerDist && sense.facingDot > MIN_FACING_DOT;
          if (sense.targetAlive && lunge.cooldown <= 0 && inReach && mayStart(world, e, enemy)) enter(world, e, enemy, "lungeWindup");
          break;
        case "lungeWindup":
          enemy.yaw = turnToward(enemy.yaw, sense.toYaw, WINDUP_TURN_RAD_PER_SEC * dt);
          if (enemy.stateTime >= def.windup) {
            enter(world, e, enemy, "lunge");
            addHitAhead(world, e, enemy, def);
          }
          break;
        case "lunge":
          move.speed = def.speed; move.accel = LUNGE_ACCEL; move.stopShort = true;
          if (enemy.stateTime >= def.active) {
            enter(world, e, enemy, "lungeRecover");
            lunge.cooldown = def.recover + def.cooldown;
          }
          break;
        case "lungeRecover":
          move.stopShort = true;
          // Wary of a masher still swinging, it backs off out of its cuts instead of standing in them.
          if (def.bristle && actsOnIt(lunge, def.bristle) && enemy.stateTime < BACK_OFF_TIME) {
            Object.assign(move, {
              dirX: -Math.sin(sense.toYaw), dirZ: -Math.cos(sense.toYaw), speed: BACK_OFF_SPEED, accel: BACK_OFF_ACCEL,
            });
          }
          if (enemy.stateTime >= def.recover) enter(world, e, enemy, "approach");
          break;
      }
    }
  };
}
