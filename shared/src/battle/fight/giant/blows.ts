/**
 * A giant's blows land on every player in their shape on the ground, not through an ActiveHit: a fist the size of a
 * player comes down on a spot, a sweep passes over whoever is under its arm. Each player is met once a blow; a dodge's
 * i-frames, hurt invulnerability and a guard work as against any foe's blow (a danger blow only by dodge or reach).
 */
import type { Entity, World } from "../../../core/ecs.js";
import type { Vec2, Vec3 } from "../../../core/math.js";
import { Body, Health, type ActiveHitData, type EnemyData } from "../../components.js";
import type { GiantData, GiantMoveDef, GiantShape } from "../../giant.js";
import { FighterStats, physicalDamage } from "../../stats.js";
import { dodging, land } from "../combat.js";
import type { FightContext } from "../context.js";
import { defend } from "../weapons/defend.js";

/** Where a shape is centered, and whether `to` (with its radius) is in it. */
export function shapeCenter(pos: Vec3, yaw: number, shape: GiantShape): Vec2 {
  const ahead = shape.kind === "circle" ? shape.aheadM : 0;
  return { x: pos.x + Math.sin(yaw) * ahead, z: pos.z + Math.cos(yaw) * ahead };
}

export function inGiantShape(pos: Vec3, yaw: number, shape: GiantShape, to: Vec3, radiusM: number): boolean {
  const c = shapeCenter(pos, yaw, shape), dx = to.x - c.x, dz = to.z - c.z, d = Math.hypot(dx, dz);
  if (shape.kind === "circle") return d - radiusM <= shape.radiusM;
  if (d + radiusM < shape.innerM || d - radiusM > shape.outerM) return false;
  return d < 1e-6 || (dx * Math.sin(yaw) + dz * Math.cos(yaw)) / d >= shape.minDot;
}

function hitOf(world: World, e: Entity, move: GiantMoveDef, dir: Vec2): ActiveHitData {
  const blunt = physicalDamage(move.damage, world.require(e, FighterStats));
  return {
    dirX: dir.x, dirZ: dir.z, range: 0, minDot: -1, attack: null, way: null,
    damage: { slash: 0, stab: 0, blunt }, knockback: move.knockback, poiseDamage: 0, danger: move.danger !== undefined,
    meet: null,
    alreadyHit: new Set(),
  };
}

/** One step of a live blow: meets every player in its shape it hasn't met yet. */
export function resolveBlow(ctx: FightContext, e: Entity, enemy: EnemyData, giant: GiantData, move: GiantMoveDef): void {
  const { world, events } = ctx, pos = world.require(e, Body).pos;
  const center = shapeCenter(pos, enemy.yaw, move.shape);
  ctx.players.forEach((target, seat) => {
    const body = world.get(target, Body), health = world.get(target, Health);
    if (!body || !health || giant.struck.includes(seat) || health.hp <= health.floor) return;
    if (dodging(world, target) || health.invuln > 0) return;
    if (!inGiantShape(pos, enemy.yaw, move.shape, body.pos, 0.35)) return;
    giant.struck.push(seat);
    const dx = body.pos.x - center.x, dz = body.pos.z - center.z, d = Math.hypot(dx, dz) || 1;
    const hit = hitOf(world, e, move, { x: dx / d, z: dz / d });
    // As a shot from where the blow comes, so a perfect block doesn't send a giant reeling.
    const from = move.shape.kind === "circle" ? { x: center.x, y: pos.y, z: center.z } : pos;
    if (defend(ctx, e, hit, target, { from, at: body.pos })) return;
    land(world, events, e, hit, target, { x: body.pos.x, y: body.pos.y, z: body.pos.z });
  });
}
