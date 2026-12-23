import type { System } from "../../../core/ecs.js";
import { toSteps } from "../../../core/time.js";
import { releaseTime } from "../../../skills/skill.js";
import { Body, Enemy, Fighter, Sidestep, Skilled } from "../../components.js";
import { aimOf } from "../aim.js";
import type { FightContext } from "../context.js";
import { enter, roll } from "./common.js";
import { evadeDanger } from "./evade.js";

/** The caster's aim counts as at the enemy within this cos of the angle. */
const AIM_MIN_DOT = 0.9;
const STEP_ACCEL = 60;


export function sidestepSystem(ctx: Pick<FightContext, "arena">): System {
  return (world) => {
    for (const [e, sidestep, enemy, body] of world.query(Sidestep, Enemy, Body)) {
      const def = sidestep.def, move = enemy.move;
      if (enemy.state === "sidestep" && enemy.stateTime >= def.stepTime) enter(world, e, enemy, "approach");
      const ownSide = world.require(e, Fighter).side;
      for (const [c, caster, from, { side: casterSide }] of world.query(Skilled, Body, Fighter)) {
        const skill = caster.casting;
        if (enemy.state !== "approach" || casterSide === ownSide || skill?.segments[0].form !== "bolt") continue;
        if (toSteps(caster.castTime) !== toSteps(Math.max(def.reactTime, releaseTime(skill) - def.leadTime))) continue;
        const dx = body.pos.x - from.pos.x, dz = body.pos.z - from.pos.z, dist = Math.hypot(dx, dz);
        const aim = aimOf(world, c).dir;
        if (dist === 0 || (dx * aim.x + dz * aim.z) / dist < AIM_MIN_DOT) continue;
        if (roll(enemy) >= def.chance) continue;
        const side = roll(enemy) < 0.5 ? 1 : -1, reachM = def.speed * def.stepTime;
        sidestep.dir = { x: (side * dz) / dist, z: (-side * dx) / dist };
        const end = { x: body.pos.x + sidestep.dir.x * reachM, z: body.pos.z + sidestep.dir.z * reachM };
        if (Math.hypot(end.x, end.z) > ctx.arena.radius - enemy.def.radius) {
          sidestep.dir = { x: -sidestep.dir.x, z: -sidestep.dir.z };
        }
        enter(world, e, enemy, "sidestep");
      }
      const away = evadeDanger(world, e, enemy, sidestep);
      if (away) {
        const reachM = def.speed * def.stepTime;
        const end = { x: body.pos.x + away.x * reachM, z: body.pos.z + away.z * reachM };
        sidestep.dir = Math.hypot(end.x, end.z) > ctx.arena.radius - enemy.def.radius ? { x: -away.x, z: -away.z } : away;
        enter(world, e, enemy, "sidestep");
      }
      if (enemy.state === "sidestep") {
        move.dirX = sidestep.dir.x; move.dirZ = sidestep.dir.z; move.speed = def.speed; move.accel = STEP_ACCEL;
      }
    }
  };
}
