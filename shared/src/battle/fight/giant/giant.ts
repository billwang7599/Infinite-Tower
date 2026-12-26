/**
 * A giant's moves, one at a time: a big wind-up it turns through until its line locks, a short live blow, then its
 * opening. Hits never stagger it (it's always armored); only a broken part brings it down (parts.ts).
 *
 *   approach ──a move fits──▶ giantWindup ──▶ giantStrike ──▶ giantRecover ──▶ approach
 *                                  ▲   (its second, in phase two) ───┘
 *   any ──a downing part breaks──▶ giantDown ──▶ approach
 */
import type { Entity, System } from "../../../core/ecs.js";
import { turnToward } from "../../../core/math.js";
import { Enemy, Health, type EnemyData } from "../../components.js";
import { Giant, type GiantData, type GiantMoveDef } from "../../giant.js";
import { enter } from "../behaviors/common.js";
import { mayStart } from "../behaviors/group.js";
import type { FightContext } from "../context.js";
import { resolveBlow } from "./blows.js";

const hpShare = (h: { hp: number; max: number }): number => h.hp / h.max;

/** In its second phase: its cooldowns shorten. */
export function raging(giant: GiantData, health: { hp: number; max: number }): boolean {
  return hpShare(health) < giant.def.rage.belowHpShare;
}

function usable(giant: GiantData, move: GiantMoveDef, i: number): boolean {
  if (giant.cooldowns[i]! > 0) return false;
  if (!move.needs) return true;
  return move.needs.some((id) => giant.def.parts.some((p, j) => p.id === id && !giant.broken[j]));
}

/** The first move that fits where its target stands, as its index; -1: none. */
export function pickMove(giant: GiantData, enemy: EnemyData): number {
  const { dist, facingDot } = enemy.sense;
  return giant.def.moves.findIndex((move, i) =>
    usable(giant, move, i) && dist >= move.fromM && dist <= move.toM && facingDot >= move.minDot);
}

const windupOf = (giant: GiantData, move: GiantMoveDef): number =>
  giant.again && move.again ? move.again.windup : move.windup;

function start(world: Parameters<System>[0], e: Entity, enemy: EnemyData, giant: GiantData, i: number): void {
  giant.move = i;
  giant.again = false;
  giant.struck = [];
  enter(world, e, enemy, "giantWindup");
}

export function giantSystem(ctx: FightContext): System {
  return (world, dt) => {
    for (const [e, giant, enemy, health] of world.query(Giant, Enemy, Health)) {
      giant.cooldowns.forEach((c, i) => { giant.cooldowns[i] = Math.max(0, c - dt); });
      enemy.armored = true;
      const move = giant.def.moves[giant.move], m = enemy.move;
      const limping = giant.def.parts.some((p, i) => p.downs && giant.broken[i]);
      switch (enemy.state) {
        case "approach": {
          if (limping) m.speed *= giant.def.limpFactor;
          const rest = giant.move < 0 ? 0 : giant.def.restTime * (raging(giant, health) ? giant.def.rage.cooldownFactor : 1);
          if (!enemy.sense.targetAlive || enemy.stateTime < rest || !mayStart(world, e, enemy)) break;
          const next = pickMove(giant, enemy);
          if (next >= 0) start(world, e, enemy, giant, next);
          break;
        }
        case "giantWindup": {
          m.speed = 0; m.halt = true;
          const windup = windupOf(giant, move!);
          if (enemy.stateTime < windup - move!.lockAt) {
            enemy.yaw = turnToward(enemy.yaw, enemy.sense.toYaw, enemy.def.turnRate * dt);
          }
          if (enemy.stateTime >= windup) {
            enter(world, e, enemy, "giantStrike");
            giant.struck = [];
            if (move!.slam) ctx.events.push({ type: "slam", enemy: e });
          }
          break;
        }
        case "giantStrike": {
          m.speed = 0; m.halt = true;
          resolveBlow(ctx, e, enemy, giant, move!);
          if (enemy.stateTime < move!.live) break;
          const missed = giant.struck.length === 0;
          if (move!.again && !giant.again && hpShare(health) < move!.again.belowHpShare) {
            enter(world, e, enemy, "giantWindup");
            giant.again = true;
            break;
          }
          const open = missed && move!.danger ? move!.danger.missOpenTime : 0;
          enter(world, e, enemy, "giantRecover", move!.recover + open);
          const factor = raging(giant, health) ? giant.def.rage.cooldownFactor : 1;
          giant.cooldowns[giant.move] = move!.recover + open + move!.cooldown * factor;
          break;
        }
        case "giantRecover":
          m.speed = 0; m.halt = true;
          if (enemy.stateTime >= enemy.duration) enter(world, e, enemy, "approach");
          break;
        case "giantDown":
          m.speed = 0; m.halt = true;
          if (enemy.stateTime >= enemy.duration) {
            // Back up, it doesn't swing straight away: every move waits its own cooldown at least a moment.
            giant.cooldowns = giant.cooldowns.map((c, i) => Math.max(c, giant.def.moves[i]!.cooldown * 0.5));
            enter(world, e, enemy, "approach");
          }
          break;
      }
    }
  };
}
