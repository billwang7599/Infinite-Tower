/**
 * A foe stepping out of a player's charged heavy (a danger blow: no block or parry stops it, only getting out of its
 * way). Not always, by its sidestep's `danger` chance, and only once it has seen the charge held for its reaction
 * time: a player who keeps holding sees it step and can turn and let go after it, so the dodge is a read, not an
 * instant perfect answer.
 */
import type { Entity, World } from "../../../core/ecs.js";
import { toSteps } from "../../../core/time.js";
import { Body, Fighter, Player, Wielder, type EnemyData, type SidestepData } from "../../components.js";
import { faces } from "../combat.js";
import { roll } from "./common.js";

/** The way a dodging foe steps (sideways off the line from `from`), or null: no charged blow it reacts to now. */
export function evadeDanger(world: World, e: Entity, enemy: EnemyData, sidestep: SidestepData): { x: number; z: number } | null {
  const use = sidestep.def.danger;
  if (!use || enemy.state !== "approach") return null;
  const side = world.require(e, Fighter).side, at = world.require(e, Body).pos;
  for (const [p, wielder, fighter, body] of world.query(Wielder, Fighter, Body)) {
    const swing = wielder.swing;
    if (fighter.side === side || !world.has(p, Player) || !swing?.move) continue;
    // It reacts once the charge has been held this long (the drawn-back, shaking blade is the tell).
    if (swing.charge !== toSteps(use.reactTime) + 1) continue;
    if (!faces(body.pos, swing.dir, at, 0.5)) continue;
    if (roll(enemy) >= use.chance) continue;
    const dx = at.x - body.pos.x, dz = at.z - body.pos.z, dist = Math.hypot(dx, dz) || 1;
    const turn = roll(enemy) < 0.5 ? 1 : -1;
    return { x: (turn * dz) / dist, z: (-turn * dx) / dist };
  }
  return null;
}
