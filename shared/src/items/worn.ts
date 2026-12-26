/**
 * What others see a player wear on the overworld: the slots big enough to show on the walking sprite, each by its
 * item, a cosmetic over what it covers. Hands are empty out there, whatever they hold in fights. The server sends it;
 * the client draws it.
 */
import type { Equipment, Slot } from "./gear.js";
import type { ItemId } from "./items.js";

export const WORN_SLOTS = ["cap", "head", "body", "back", "hip"] as const;
export type WornSlot = (typeof WORN_SLOTS)[number];
export type WornGear = Partial<Record<WornSlot, ItemId>>;

const COSMETIC_OVER: Partial<Record<WornSlot, Slot>> = {
  cap: "capCosmetic", head: "headCosmetic", body: "bodyCosmetic",
};

export function wornGear(equipment: Equipment): WornGear {
  const worn: WornGear = {};
  for (const slot of WORN_SLOTS) {
    const over = COSMETIC_OVER[slot], item = (over && equipment[over]) || equipment[slot];
    if (item) worn[slot] = item;
  }
  return worn;
}

export const sameWorn = (a: WornGear, b: WornGear): boolean => WORN_SLOTS.every((slot) => a[slot] === b[slot]);
