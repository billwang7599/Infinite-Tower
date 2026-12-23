import type { Entity } from "../../../core/ecs.js";
import type { Vec3 } from "../../../core/math.js";
import { SKILL_EFFECTS } from "../../../skills/effects.js";
import type { SkillElement } from "../../../skills/skill.js";
import { typedDamage } from "../../../weapons/weapons.js";
import { Health, type ActiveHitData } from "../../components.js";
import { modsOf } from "../../statuses.js";
import { dodging } from "../combat.js";
import type { FightContext } from "../context.js";
import { defend } from "../weapons/defend.js";
import { skillHitDamage, strike } from "./strike.js";

/**
 * Powers meet a defence as blows do: a dodge's i-frames and hurt invulnerability let them through untouched, and a
 * guard facing where they come from takes them as an arrow's (one rule, defend): held, a chip and their damage in
 * stamina (an enemy's poise), as for a heavy; perfect, nothing. A blocked power puts on no statuses.
 */
export const passesThrough = (ctx: FightContext, target: Entity): boolean =>
  dodging(ctx.world, target) || ctx.world.require(target, Health).invuln > 0;

/** True if it was stopped: by a guard, or passing through a dodge. `from`: where it came from, for the guard. */
export function guarded(
  ctx: FightContext, caster: Entity, target: Entity, elements: readonly SkillElement[], from: Vec3, at: Vec3, factor: number,
): boolean {
  if (passesThrough(ctx, target)) return true;
  const { world } = ctx;
  // defend scales by the caster's damage dealt again; skillHitDamage has it already.
  const amount = skillHitDamage(world, caster, target, elements, factor) / (modsOf(world, caster).damageDealtFactor || 1);
  const dx = at.x - from.x, dz = at.z - from.z, len = Math.hypot(dx, dz) || 1;
  const hit: ActiveHitData = {
    dirX: dx / len, dirZ: dz / len, range: 0, minDot: 1, attack: "heavy", way: null, danger: false, meet: null,
    damage: typedDamage((type) => (type === "blunt" ? amount : 0)),
    knockback: elements.includes("air") ? SKILL_EFFECTS.elements.air.knockbackSpeed * factor : 0,
    poiseDamage: amount + (elements.includes("earth") ? SKILL_EFFECTS.elements.earth.poiseDamage * factor : 0),
    alreadyHit: new Set(),
  };
  return defend(ctx, caster, hit, target, { from, at });
}

/** A power's hit on one target, unless a guard or a dodge stops it. True if it landed. `blow`: strike.ts's. */
export function strikeGuarded(
  ctx: FightContext, caster: Entity, target: Entity, elements: readonly SkillElement[], from: Vec3, at: Vec3, factor = 1,
  blow = false,
): boolean {
  if (guarded(ctx, caster, target, elements, from, at, factor)) return false;
  strike(ctx.world, ctx.events, caster, target, elements, from, factor, blow);
  return true;
}
