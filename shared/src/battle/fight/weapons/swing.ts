import type { Entity, System, World } from "../../../core/ecs.js";
import type { Vec2 } from "../../../core/math.js";
import type { Equipment, Hand } from "../../../items/gear.js";
import { HYBRID, strikeDamage, strikeOf, type Strike, type Way } from "../../../weapons/hybrid.js";
import { appliedStrength, meleeOf } from "../../../weapons/kinds.js";
import { weaponHandIn, weaponIn, type MeleeWeapon } from "../../../weapons/weapons.js";
import { ActiveHit, Wielder, type SwingData, type WielderData } from "../../components.js";
import { FighterStats } from "../../stats.js";
import { addHit } from "../combat.js";
import { holdsCharge } from "./danger.js";
import { holdReply } from "./rally.js";

export const handsOf = (equipment: Equipment, active: Hand = "rightHand"): WielderData["hands"] =>
  ({ rightHand: equipment.rightHand, leftHand: equipment.leftHand, active });

export const bladeLive = (swing: SwingData): boolean => swing.step >= swing.liveAt && swing.step < swing.liveUntil;

export const strengthIn = (world: World, e: Entity): number =>
  appliedStrength(world.require(e, Wielder).hands, world.require(e, FighterStats).strength);

export function startWaySwing(
  world: World, e: Entity, weapon: MeleeWeapon, strike: Strike, way: Way, windupTime: number, power: number, dir: Vec2,
): void {
  const melee = meleeOf(weapon);
  world.remove(e, ActiveHit);
  if (!melee) return;
  const stats = world.require(e, FighterStats), wielder = world.require(e, Wielder), strength = strengthIn(world, e);
  wielder.swing = {
    attack: strike === "heavy" ? "heavy" : "light", way, dir, step: 0,
    ...melee.steps(weapon, strike, windupTime, strength, wielder.pace),
    damage: strikeDamage(weapon, strike, power, { ...stats, strength }),
    poiseDamage: weapon.strikes[strike].poiseDamage, whiffed: false, ...(wielder.comboTime > 0 && { chained: true }),
    hand: weaponHandIn(wielder.hands) ?? "rightHand", move: null, charge: 0, danger: false,
  };
  holdReply(world, e, wielder.swing);
}

export function endChain(wielder: WielderData): void {
  wielder.comboTime = 0;
  for (const chain of Object.values(wielder.chains)) Object.assign(chain, { combo: null, momentum: 0 });
}

export function endSwing(world: World, e: Entity): void {
  world.remove(e, ActiveHit);
  const wielder = world.get(e, Wielder);
  if (wielder) wielder.swing = null;
}

// Runs after the controllers and brains, which start and end swings.
export function weaponSystem(): System {
  return (world) => {
    for (const [e, wielder] of world.query(Wielder)) {
      const swing = wielder.swing, weapon = weaponIn(wielder.hands), melee = meleeOf(weapon);
      if (!swing) continue;
      if (!weapon || !melee || swing.step >= swing.endAt) {
        endSwing(world, e);
        continue;
      }
      if (!bladeLive(swing)) world.remove(e, ActiveHit);
      else if (!world.has(e, ActiveHit)) {
        addHit(world, e, swing.dir.x, swing.dir.z, {
          ...melee.shape(swing.way, wielder.armReachM, weapon), damage: swing.damage, poiseDamage: swing.poiseDamage,
          knockback: HYBRID[strikeOf(swing.attack, swing.way)].knockbackSpeed, attack: swing.attack, way: swing.way,
          danger: swing.danger,
        });
      }
      if (!holdsCharge(world, e, swing)) swing.step++;
    }
  };
}
