import type { Entity, World } from "../../../core/ecs.js";
import { toSteps } from "../../../core/time.js";
import { HYBRID, parryKind, parryWindowTime, swingWeight, type ParryKind } from "../../../weapons/hybrid.js";
import { meleeIn } from "../../../weapons/kinds.js";
import { Body, Wielder, type ActiveHitData } from "../../components.js";
import { faces, stagger } from "../combat.js";
import type { FightEvent } from "../context.js";
import { dangerous } from "./danger.js";
import { deflect, grind } from "./rally.js";
import { endChain, strengthIn } from "./swing.js";

const CLASH_STEPS = toSteps(HYBRID.parry.clashTime);

function weightOf(world: World, e: Entity): number {
  const wielder = world.require(e, Wielder);
  return swingWeight(meleeIn(wielder.hands)!, strengthIn(world, e), wielder.swing?.attack === "heavy");
}

const windowSteps = (world: World, e: Entity) => toSteps(parryWindowTime(meleeIn(world.require(e, Wielder).hands)!));

function recoil(world: World, e: Entity, time: number): void {
  endChain(world.require(e, Wielder));
  stagger(world, e, time);
}

function deflected(world: World, events: FightEvent[], parrier: Entity, parried: Entity, kind: ParryKind): void {
  deflect(world, events, parrier, parried, kind, weightOf(world, parrier) / weightOf(world, parried));
}

// Whichever blade went live first meets the other; within CLASH_STEPS of each other they clash.
export function parries(world: World, events: FightEvent[], attacker: Entity, hit: ActiveHitData, target: Entity): boolean {
  const theirs = world.get(attacker, Wielder)?.swing, mine = world.get(target, Wielder)?.swing;
  // A danger move is neither parried nor parries.
  if (!theirs || !mine || hit.way === null || dangerous(hit) || dangerous(mine)) return false;
  const kind = parryKind(mine.way, hit.way);
  if (!kind) return false;
  if (!faces(world.require(target, Body).pos, mine.dir, world.require(attacker, Body).pos, HYBRID.block.minDot)) {
    return false;
  }
  // The weapon system has run this step, so the swing's clock is one on.
  const sinceLive = mine.step - 1 - mine.liveAt;
  if (Math.abs(sinceLive) <= CLASH_STEPS && theirs.attack === "heavy" && mine.attack === "heavy") {
    grind(world, events, attacker, target);
  } else if (Math.abs(sinceLive) <= CLASH_STEPS) {
    recoil(world, attacker, HYBRID.parry.clashStaggerTime);
    recoil(world, target, HYBRID.parry.clashStaggerTime);
    events.push({ type: "parry", by: target, target: attacker, clash: true });
  } else if (sinceLive > 0 && sinceLive <= windowSteps(world, target)) deflected(world, events, target, attacker, kind);
  else if (sinceLive < 0 && -sinceLive <= windowSteps(world, attacker)) deflected(world, events, attacker, target, kind);
  else return false;
  return true;
}
