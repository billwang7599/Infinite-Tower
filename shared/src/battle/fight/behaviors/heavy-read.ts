/**
 * A swordsman's answer to heavies thrown one after another (its attack's `heavyParry`): it counts its target's heavies
 * in a row as each begins, and from the second meets one with a parry now and then, more often the longer the run.
 * Decided once per heavy, as soon as it's free; the parry itself keeps every timing rule (weapon.ts `parry`).
 */
import type { SwingData, WeaponAttackData } from "../../components.js";
import type { EnemyData } from "../../components.js";
import { roll } from "./common.js";

/** Counts its target's heavies begun in a row (a light or a stab starts over), as each swing starts. */
export function countHeavies(attack: WeaponAttackData, theirs: SwingData): void {
  attack.heaviesSeen = theirs.attack === "heavy" ? attack.heaviesSeen + 1 : 0;
}

/** Whether it meets this heavy with a parry: once per swing (`answered`), a plain heavy, the second of a run or later. */
export function parriesHeavy(enemy: EnemyData, attack: WeaponAttackData, theirs: SwingData): boolean {
  const use = attack.def.heavyParry;
  if (!use || attack.answered || theirs.attack !== "heavy" || theirs.danger || attack.heaviesSeen < 2) return false;
  attack.answered = true;
  return roll(enemy) < (attack.heaviesSeen >= 3 ? use.againChance : use.firstChance);
}
