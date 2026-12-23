/**
 * Meeting a monster (plan/combat-v2.md, "it has to work against monsters"): most foes have no weapon to parry, so a
 * cut that meets a claw, bite or lunge at the right moment knocks it aside instead. The monster is worn (its poise, as
 * in a rally, wear.ts) and reels a beat; the cutter's swing ends there, so it flows straight into its next. A monster
 * doesn't parry back: it answers with its own next attack, so the rhythm is its attack string. Worn out, it goes down
 * for the one big blow (breakGuard). Which attacks can be met, and from where, is the attack's data (defs.ts
 * MeetFrom); rushes, slams and danger moves have none and are never met.
 */
import type { Entity, World } from "../../../core/ecs.js";
import { toSteps } from "../../../core/time.js";
import { HYBRID, isSwing, parryKind, parryWindowTime } from "../../../weapons/hybrid.js";
import { meleeIn } from "../../../weapons/kinds.js";
import { ActiveHit, Body, Enemy, Player, Wielder, type ActiveHitData, type SwingData } from "../../components.js";
import { faces, stagger } from "../combat.js";
import type { FightEvent } from "../context.js";
import { dangerous } from "./danger.js";
import { RALLY } from "./rally.js";
import { endSwing } from "./swing.js";
import { wear, WEAR } from "./wear.js";

export const MEET = {
  /** How long a met monster reels, its attack knocked aside: long enough to see, short of a stagger. */
  recoilTime: 0.4,
  /**
   * Its bar's share a full meet wears: a little over a rally parry's, since its poise comes back between its attacks
   * and nothing else wears it; about five meets in a row break it.
   */
  wear: 0.28,
  /** Steps a cut may go live after the monster's attack arrives and still meet it (a clash's). */
  lateTime: HYBRID.parry.clashTime,
} as const;

/** How a cut meets a monster's attack: "full", "partial" (off by a way), or null. */
export function meetKind(mine: SwingData, from: ActiveHitData["meet"]): "full" | "partial" | null {
  if (from === null || !isSwing(mine.way) || mine.danger) return null;
  return from === "front" ? "full" : parryKind(mine.way, from);
}

/** Whether `player`'s cut is timed to meet an attack arriving now: live, or going live within a beat. */
function timed(world: World, player: Entity, mine: SwingData): boolean {
  // The weapon system has run this step, so the swing's clock is one on.
  const sinceLive = mine.step - 1 - mine.liveAt, weapon = meleeIn(world.require(player, Wielder).hands);
  return weapon !== null && sinceLive >= -toSteps(MEET.lateTime) && sinceLive <= toSteps(parryWindowTime(weapon));
}

/**
 * Called for each hit about to land, before blocks: whether a cut met a monster's attack instead. Either side may be
 * the hit: the monster's attack reaching a player whose cut is timed to meet it, or a player's live cut reaching a
 * monster whose meetable attack is under way at them.
 */
export function meets(world: World, events: FightEvent[], attacker: Entity, hit: ActiveHitData, target: Entity): boolean {
  let beast: Entity, player: Entity, theirs: ActiveHitData | undefined;
  if (hit.meet !== null && world.has(target, Player)) {
    [beast, player, theirs] = [attacker, target, hit];
  } else if (world.has(attacker, Player) && world.has(target, Enemy)) {
    [beast, player, theirs] = [target, attacker, world.get(target, ActiveHit)];
    if (!theirs || theirs.meet === null || theirs.alreadyHit.has(player)) return false;
    // Its attack is at this player.
    const at = { x: theirs.dirX, z: theirs.dirZ };
    if (!faces(world.require(beast, Body).pos, at, world.require(player, Body).pos, theirs.minDot)) return false;
  } else return false;
  if (dangerous(theirs) || !world.has(beast, Enemy)) return false;
  const mine = world.get(player, Wielder)?.swing;
  if (!mine) return false;
  const kind = meetKind(mine, theirs.meet);
  if (!kind || !timed(world, player, mine)) return false;
  if (!faces(world.require(player, Body).pos, mine.dir, world.require(beast, Body).pos, HYBRID.block.minDot)) return false;
  knockAside(world, events, player, beast, kind);
  return true;
}

/** `player`'s cut met `beast`'s attack: it's knocked aside and worn; the cut ends, free for the next. */
export function knockAside(
  world: World, events: FightEvent[], player: Entity, beast: Entity, kind: "full" | "partial",
): void {
  const enemy = world.require(beast, Enemy);
  world.remove(beast, ActiveHit);
  // Knocked out of its attack: nothing holds it up now.
  enemy.armored = false;
  const broken = wear(world, events, beast, MEET.wear * (kind === "full" ? 1 : RALLY.partialWear));
  if (!broken) stagger(world, beast, MEET.recoilTime);
  endSwing(world, player);
  wear(world, events, player, WEAR.parrier);
  events.push({ type: "meet", by: player, target: beast, partial: kind === "partial" });
}
