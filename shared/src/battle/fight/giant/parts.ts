/**
 * A blow on a giant goes to the part nearest the striker (or where a projectile struck) among those open now; a part
 * takes its own share and may break, which changes the fight (a leg brings it down). Called by combat.ts once the
 * blow has hurt the giant as any foe.
 */
import type { Entity, World } from "../../../core/ecs.js";
import type { Vec3 } from "../../../core/math.js";
import { Body, Enemy, Health } from "../../components.js";
import { Giant, partAt, partOpen, type GiantData, type GiantPartDef } from "../../giant.js";
import type { EnemyData } from "../../components.js";
import type { FightEvent } from "../context.js";
import { enter } from "../behaviors/common.js";

/** The part a blow from `from` strikes, as its index; -1: none (the body). */
export function struckPart(giant: GiantData, enemy: EnemyData, pos: Vec3, from: { x: number; z: number }): number {
  let best = -1, bestM = giant.def.partReachM;
  giant.def.parts.forEach((part, i) => {
    if (!partOpen(giant, enemy, part)) return;
    const at = partAt(pos, enemy.yaw, part);
    const edgeM = Math.hypot(from.x - at.x, from.z - at.z) - part.radiusM;
    if (edgeM <= bestM) { best = i; bestM = edgeM; }
  });
  return best;
}

/** Brings it down for the def's time: whatever it was doing stops. */
function down(world: World, e: Entity, enemy: EnemyData, giant: GiantData): void {
  if (enemy.state === "dead") return;
  enter(world, e, enemy, "giantDown", giant.def.downTime);
  giant.again = false;
  giant.struck = [];
}

function breakPart(world: World, events: FightEvent[], e: Entity, enemy: EnemyData, giant: GiantData, i: number, part: GiantPartDef): void {
  giant.broken[i] = true;
  giant.partHp[i] = 0;
  if (part.downs) down(world, e, enemy, giant);
  events.push({ type: "partBreak", enemy: e, part: part.id });
}

/**
 * After a blow landed on `target`: if it's a giant, the blow's damage is scaled by the part it struck, and that part
 * takes it. `at`: where a projectile struck.
 */
export function struckGiant(world: World, events: FightEvent[], attacker: Entity, target: Entity, at?: Vec3): void {
  const giant = world.get(target, Giant);
  if (!giant) return;
  const enemy = world.require(target, Enemy), health = world.require(target, Health);
  let hit: Extract<FightEvent, { type: "hit" }> | null = null;
  for (const ev of events) if (ev.type === "hit" && ev.target === target) hit = ev;
  if (!hit) return;
  const from = at ?? world.require(attacker, Body).pos;
  const i = struckPart(giant, enemy, world.require(target, Body).pos, from);
  const part = giant.def.parts[i];
  const factor = part?.damageFactor ?? giant.def.bodyDamageFactor;
  const damage = hit.damage * factor;
  // A blow that already finished it stays a kill.
  if (health.hp > 0) health.hp = Math.max(0, health.hp - (damage - hit.damage));
  hit.damage = damage;
  if (!part) return;
  hit.part = part.id;
  if (giant.broken[i] || part.hp <= 0) return;
  giant.partHp[i] = Math.max(0, giant.partHp[i]! - damage);
  if (giant.partHp[i] === 0 && health.hp > health.floor) breakPart(world, events, target, enemy, giant, i, part);
}
