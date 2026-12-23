/**
 * An enemy's chase burst (fight/weapons/burst.ts, the player's rules): when its target backs off out of reach, it runs
 * them down in a running strike, whose long wind-up and leap are the readable start.
 */
import type { Entity, World } from "../../../core/ecs.js";
import { Body, type EnemyData } from "../../components.js";
import type { ChaseBurstDef } from "../../defs.js";

/** Only facing the target this squarely (cos). */
const MIN_FACING_DOT = 0.9;

/** Whether `target` is backing off from `enemy` within its chase burst's range, fast enough to chase. */
export function chaseBurstNow(world: World, enemy: EnemyData, def: ChaseBurstDef | undefined, target: Entity): boolean {
  const sense = enemy.sense;
  if (!def || sense.dist < def.minM || sense.dist > def.maxM || sense.facingDot < MIN_FACING_DOT) return false;
  const v = world.require(target, Body).vel, away = { x: Math.sin(sense.toYaw), z: Math.cos(sense.toYaw) };
  return v.x * away.x + v.z * away.z >= def.awaySpeed;
}
