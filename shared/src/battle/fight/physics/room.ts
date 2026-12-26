/**
 * How far a fighter may still go toward a foe's body ahead before touching it: what stops a carry (a swing's, a
 * beast's rush) at the body it meets rather than shoving it along (an agents' pick: no walking a foe into the wall).
 */
import type { Entity, World } from "../../../core/ecs.js";
import type { Vec2 } from "../../../core/math.js";
import { Body, Fighter, Health, Player } from "../../components.js";
import type { ArenaPhysics } from "./arena-physics.js";
import { TOUCH_MARGIN } from "./move.js";

/** A carry stops this far (m) short of a foe's body: outside the physics' touch, so it never carries them along. */
const STOP_SHORT_M = 2 * TOUCH_MARGIN;

/**
 * How far (m) `e` can go along `dir` (a unit vector) before its body comes up against a living foe's ahead of it
 * (just short of where the physics counts touching), looking no further than `within`. A dodging player is no
 * body to stop at; a reeling one is, though the physics lets them pass (an agents' pick: a rush that breaks a guard
 * ends at the staggered player rather than inside them). With `onlyReeling`, only a reeling player counts: what stops
 * an ordinary walk, which shoves anyone solid along but would pass into one who isn't.
 */
export function roomAhead(
  physics: ArenaPhysics, world: World, e: Entity, dir: Vec2, within: number, onlyReeling = false,
): number {
  const mine = world.require(e, Body), side = world.require(e, Fighter).side;
  let room = Infinity;
  for (const [o, other, body, health] of world.query(Fighter, Body, Health)) {
    if (o === e || other.side === side || health.hp <= health.floor) continue;
    const player = world.get(o, Player);
    if (player?.action === "dodge" || (onlyReeling && !(player && health.hitstun > 0))) continue;
    if ((body.pos.x - mine.pos.x) * dir.x + (body.pos.z - mine.pos.z) * dir.z <= 0) continue;
    const touch = physics.contact(mine.collider, mine.pos, body.collider, within + STOP_SHORT_M);
    if (touch) room = Math.min(room, Math.max(0, touch.distance - STOP_SHORT_M));
  }
  return room;
}
