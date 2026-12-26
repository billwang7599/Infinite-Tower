/**
 * An item in the bag against what's worn where it would go: a weapon against the one in hand (the right hand's
 * first), anything else worn against what's in its slot. Lines only for what differs, as signed changes.
 */
import {
  DAMAGE_TYPES, isWeapon, itemDef, SLOTS, weaponDamage, WEAPONS, type Equipment, type ItemId, type Slot,
} from "@infinite-tower/shared";
import { DAMAGE_NAME, formatWeight } from "./itemInfo.js";

export interface CompareLine {
  label: string;
  /** "+4", "−1.5": the bag item's value less the worn one's. */
  change: string;
  /** Whether the change is for the better (more damage, less weight). */
  better: boolean;
}

export interface Comparison {
  /** The worn item it's measured against. */
  worn: ItemId;
  lines: CompareLine[];
}

const HANDS: readonly Slot[] = ["rightHand", "leftHand"];

/** The worn item `item` would be weighed against, or null if nothing like it is worn. */
export function wornCounterpart(item: ItemId, equipment: Equipment): ItemId | null {
  const on = itemDef(item).wearable?.on;
  if (isWeapon(item)) {
    for (const slot of HANDS) {
      const held = equipment[slot];
      if (held && isWeapon(held)) return held;
    }
    return null;
  }
  if (!on || on === "hand" || itemDef(item).wearable?.cosmetic) return null;
  const slot = SLOTS.find((s) => equipment[s] !== null && itemDef(equipment[s]!).wearable?.on === on
    && !itemDef(equipment[s]!).wearable?.cosmetic);
  return slot ? equipment[slot] : null;
}

const signed = (n: number): string => {
  const rounded = Math.round(n * 10) / 10;
  return rounded > 0 ? `+${formatWeight(rounded)}` : `−${formatWeight(-rounded)}`;
};

export function compareWithWorn(item: ItemId, equipment: Equipment): Comparison | null {
  const worn = wornCounterpart(item, equipment);
  if (!worn || worn === item) return null;
  const lines: CompareLine[] = [];
  if (isWeapon(item) && isWeapon(worn)) {
    const mine = weaponDamage(WEAPONS[item]), theirs = weaponDamage(WEAPONS[worn]);
    for (const type of DAMAGE_TYPES) {
      const diff = mine[type] - theirs[type];
      if (Math.abs(diff) >= 0.05) lines.push({ label: DAMAGE_NAME[type], change: signed(diff), better: diff > 0 });
    }
  }
  const weightDiff = itemDef(item).weight - itemDef(worn).weight;
  if (Math.abs(weightDiff) >= 0.05) {
    lines.push({ label: "Weight", change: signed(weightDiff), better: weightDiff < 0 });
  }
  return { worn, lines };
}
