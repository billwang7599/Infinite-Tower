import type { Entity, World } from "../../../core/ecs.js";
import { FIXED_DT, toSteps } from "../../../core/time.js";
import { shotOf } from "../../../skills/effects.js";
import {
  CHAIN, chainKind, guardRaiseTime, HYBRID, lastFeintStep, perfectBlockTime, MOMENTUM, momentumDamage, strikeCost,
  windupTime, type ChainKind, type Strike, type Way,
} from "../../../weapons/hybrid.js";
import { meleeOf, rangedOf } from "../../../weapons/kinds.js";
import { isMelee, weaponHandIn, type Guard, type MeleeWeapon, type Weapon } from "../../../weapons/weapons.js";
import type { PlayerData, StaminaData, WielderData } from "../../components.js";
import type { PlayerInputData } from "../../input.js";
import { PLAYER } from "../../player.js";
import type { FightEvent } from "../context.js";
import { imbueOf } from "../skills/cast.js";
import { canPayStamina, payStamina, spend } from "../combat.js";
import { modsOf } from "../../statuses.js";
import { canSwing, committed, feint } from "../weapons/commit.js";
import { CHARGED_HEAVY } from "../weapons/danger.js";
import { meetingWindup } from "../weapons/rally.js";
import { endChain, startWaySwing, strengthIn } from "../weapons/swing.js";
import { drawBow } from "./bow.js";
import { startAction } from "./controller.js";
import { burstCostFactor, burstPower, burstWindup, withBurst } from "../weapons/burst.js";
import { burstForStrike, burstKindOf } from "./burst.js";

export interface SwordTurn {
  world: World;
  e: Entity;
  dt: number;
  events: FightEvent[];
  player: PlayerData;
  input: PlayerInputData;
  wielder: WielderData;
  stamina: StaminaData;
  weapon: Weapon | null;
  guard: Guard | null;
  stunned: boolean;
  free: boolean;
}

const UNAIMED = "tb";

export function readSword(t: SwordTurn): void {
  const { player, input, wielder, guard, dt } = t, swing = wielder.swing;
  const locked = swing !== null && committed(swing);
  const attackPressed = t.weapon !== null && input.attack !== null && input.attack !== player.last.attack;
  player.way = meleeOf(t.weapon) ? input.way : null;
  if (attackPressed) {
    player.queued = input.attack;
    player.attackBuffer = PLAYER.inputBuffer;
  } else if (!locked && canSwing(wielder)) player.attackBuffer = Math.max(0, player.attackBuffer - dt);
  // A bow's draw held through a dodge stays buffered, so it draws again as the dodge ends, as a buffered attack does.
  if (player.action === "dodge" && input.attackHeld && player.queued === "light" && t.weapon && !isMelee(t.weapon)) {
    player.attackBuffer = PLAYER.inputBuffer;
  }
  const blockPressed = input.block && !player.last.block;
  const feinted = blockPressed && !t.stunned && player.action === "attack" && swing?.attack === "heavy"
    && swing.step <= lastFeintStep(swing.liveAt) && !swing.danger && t.stamina.value > 0;
  player.sinceBlockPress += dt;
  if (blockPressed) {
    const rested = toSteps(player.sinceBlockPress) >= toSteps(HYBRID.block.remashTime);
    player.perfectBlockLeft = guard && !feinted && rested
      ? guardRaiseTime(guard, strengthIn(t.world, t.e)) + perfectBlockTime(guard) : 0;
    player.sinceBlockPress = 0;
  } else player.perfectBlockLeft = Math.max(0, player.perfectBlockLeft - dt);
  if (wielder.comboTime > 0) {
    wielder.comboTime -= dt;
    if (wielder.comboTime <= 0) endChain(wielder);
  }
  if (feinted) {
    feint(t.world, t.e, t.events);
    spend(t.stamina, HYBRID.feint.cost);
    player.action = "none";
    player.attackBuffer = 0;
  }
}

function strike(t: SwordTurn, strike: Strike, weapon: MeleeWeapon): void {
  const { world, e, player, input, wielder } = t;
  const hand = weaponHandIn(wielder.hands)!, chain = wielder.chains[hand], last = wielder.swing;
  if (wielder.comboTime <= 0) endChain(wielder);
  if (last && last.hand !== hand) wielder.chains[last.hand].recoverSteps = last.endAt - last.step;
  const way: Way = strike === "stab" ? "stab" : player.way ?? UNAIMED;
  let kind: ChainKind = "opening", power: number;
  if (way === "stab") {
    power = 1 + chain.momentum * MOMENTUM.stabBonusPerPoint;
    Object.assign(chain, { combo: null, momentum: 0 });
  } else {
    kind = chainKind(chain.combo, way);
    chain.momentum = Math.min(MOMENTUM.max, chain.momentum + MOMENTUM.gain[kind]);
    chain.combo = way;
    power = momentumDamage(chain.momentum);
  }
  const burst = burstForStrike(world, e, player, input);
  power *= burstPower(burst);
  let windup = burstWindup(meetingWindup(world, e, way, windupTime(weapon, strike, kind, wielder.pace)), burst);
  const imbue = imbueOf(world, e)?.[1];
  if (imbue) windup /= shotOf(imbue.skill.segments[imbue.segment]!).swiftFactor;
  startAction(world, e, player, "attack", input.aimX, input.aimZ);
  startWaySwing(world, e, weapon, strike, way, windup, power, { x: input.aimX, z: input.aimZ });
  // A heavy out of a dash or a run carries its speed and can't charge: never a leap's speed on a danger blow.
  if (strike === "heavy" && !burst) wielder.swing!.move = CHARGED_HEAVY;
  if (burst) withBurst(wielder.swing!, burst);
  wielder.comboTime = wielder.swing!.endAt * FIXED_DT + CHAIN.gapTime;
}

export function attackOrBlock(t: SwordTurn): boolean {
  const { world, e, player, input, wielder, stamina, weapon } = t, ranged = rangedOf(weapon);
  if (ranged && drawBow(t, ranged)) return true;
  const melee = isMelee(weapon) ? weapon : null;
  const cost = melee && player.queued !== null
    ? strikeCost(melee, player.queued, strengthIn(world, e), wielder.pace) * modsOf(world, e).attackCostFactor
      * burstCostFactor(burstKindOf(player))
    : 0;
  if ((t.free || burstKindOf(player) !== null) && melee && player.attackBuffer > 0 && player.queued !== null && canSwing(wielder)
    && canPayStamina(world, e, stamina, cost)) {
    strike(t, player.queued, melee);
    payStamina(world, e, stamina, cost);
    player.attackBuffer = 0;
    return true;
  }
  if (player.action === "block" && !input.block) {
    player.action = "none";
    return true;
  }
  if (player.action !== "none" || !t.guard || !input.block || !player.grounded) return false;
  startAction(world, e, player, "block", input.aimX, input.aimZ);
  endChain(wielder);
  return true;
}
