import type { Entity, System, World } from "../../../core/ecs.js";
import { turnToward, type Vec2 } from "../../../core/math.js";
import { FIXED_DT, toSteps } from "../../../core/time.js";
import { HYBRID, weaponTime } from "../../../weapons/hybrid.js";
import type { Hand } from "../../../items/gear.js";
import { isMelee, isWeapon, weaponHandIn, WEAPONS } from "../../../weapons/weapons.js";
import { ActiveHit, Body, Fighter, Health, Wielder, type SwingData, type WielderData } from "../../components.js";
import type { FightEvent } from "../context.js";
import type { ArenaPhysics } from "../physics/arena-physics.js";
import { TOUCH_MARGIN } from "../physics/move.js";
import { bladeLive, endChain, endSwing, strengthIn } from "./swing.js";

const { swinging } = HYBRID;
/** A carry stops this far (m) short of a foe's body: outside the physics' touch, so it never carries them along. */
const STOP_SHORT_M = 2 * TOUCH_MARGIN;

/** The weapon in `hand`'s whiff or feint recovery, at its wielder's grip strength. */
function recoverTimeOf(world: World, e: Entity, hand: Hand, time: "whiffRecoverTime" | "feintRecoverTime"): number {
  const item = world.require(e, Wielder).hands[hand], weapon = isWeapon(item) ? WEAPONS[item] : null;
  return isMelee(weapon) ? weaponTime(weapon, time, strengthIn(world, e)) : 0;
}

export const committed = (swing: SwingData): boolean => swing.step < (swing.whiffed ? swing.endAt : swing.liveUntil);

export function canSwing(wielder: WielderData): boolean {
  const hand = weaponHandIn(wielder.hands), swing = wielder.swing;
  if (hand === null) return true;
  return wielder.chains[hand].recoverSteps === 0 && !(swing?.hand === hand && swing.step < swing.endAt);
}

/**
 * How far (m) `e` can go along `dir` before its body comes up against a living foe's ahead of it (just short of
 * where the physics counts touching), looking no further than `within`.
 */
function roomAhead(physics: ArenaPhysics, world: World, e: Entity, dir: Vec2, within: number): number {
  const mine = world.require(e, Body), side = world.require(e, Fighter).side;
  let room = Infinity;
  for (const [o, other, body, health] of world.query(Fighter, Body, Health)) {
    if (o === e || other.side === side || health.hp <= health.floor) continue;
    if ((body.pos.x - mine.pos.x) * dir.x + (body.pos.z - mine.pos.z) * dir.z <= 0) continue;
    const touch = physics.contact(mine.collider, mine.pos, body.collider, within + STOP_SHORT_M);
    if (touch) room = Math.min(room, Math.max(0, touch.distance - STOP_SHORT_M));
  }
  return room;
}

/**
 * How fast a swing carries its wielder along its way, or null when it doesn't. It carries no further than the body
 * of a foe ahead (an agents' pick): a blade lands on a foe, it doesn't walk them back.
 */
export function carrySpeed(physics: ArenaPhysics, world: World, e: Entity, swing: SwingData): number | null {
  const speed = bladeLive(swing) ? swinging.lungeSpeed
    : swing.whiffed && swing.step < swing.endAt ? swinging.whiffCarrySpeed : null;
  return speed === null ? null : Math.min(speed, roomAhead(physics, world, e, swing.dir, speed * FIXED_DT) / FIXED_DT);
}

export function steer(world: World, e: Entity, swing: SwingData, want: Vec2, dt: number): void {
  if (!bladeLive(swing)) return;
  const yaw = turnToward(
    Math.atan2(swing.dir.x, swing.dir.z), Math.atan2(want.x, want.z), swinging.liveTurnRadPerSec * dt);
  swing.dir = { x: Math.sin(yaw), z: Math.cos(yaw) };
  const hit = world.get(e, ActiveHit);
  if (hit) Object.assign(hit, { dirX: swing.dir.x, dirZ: swing.dir.z });
}

export function feint(world: World, e: Entity, events: FightEvent[]): void {
  const wielder = world.require(e, Wielder), swing = wielder.swing;
  if (swing) {
    wielder.chains[swing.hand].recoverSteps = toSteps(recoverTimeOf(world, e, swing.hand, "feintRecoverTime"));
  }
  endSwing(world, e);
  endChain(wielder);
  events.push({ type: "feint", by: e });
}

// Runs after the hits, so a blade's last live step has met whoever it would.
export function commitSystem(): System {
  return (world) => {
    for (const [e, wielder] of world.query(Wielder)) {
      for (const chain of Object.values(wielder.chains)) chain.recoverSteps = Math.max(0, chain.recoverSteps - 1);
      const swing = wielder.swing, hit = world.get(e, ActiveHit);
      if (!swing || swing.whiffed || swing.step !== swing.liveUntil || !hit || hit.alreadyHit.size > 0) continue;
      const steps = toSteps(recoverTimeOf(world, e, swing.hand, "whiffRecoverTime"));
      swing.whiffed = true;
      swing.endAt += steps;
      if (wielder.comboTime > 0) wielder.comboTime += steps * FIXED_DT;
    }
  };
}
