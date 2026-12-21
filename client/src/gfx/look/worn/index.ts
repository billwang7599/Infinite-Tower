/** What a player wears (shared's WornGear, as the server sends it), as wear for the overworld's chibi. */
import { WORN_SLOTS, type ItemId, type WornGear } from "@infinite-tower/shared";
import type { Art } from "../art.js";
import { STARTER_CLOTHES, type Wear } from "../outfit.js";
import { CLOTHES } from "./clothes.js";
import { heldArt } from "./held.js";

export { CLOTHES } from "./clothes.js";
export { HELD } from "./held.js";

/** Over the starter clothes, in WORN_SLOTS' order; anything with no drawing yet is left off. */
export function wornWear(gear: WornGear): Wear {
  const wear: Record<string, Art> = { ...STARTER_CLOTHES };
  for (const slot of WORN_SLOTS) {
    const item: ItemId | undefined = gear[slot];
    if (!item) continue;
    const art = slot === "rightHand" ? heldArt(item, slot, gear.leftHand)
      : slot === "leftHand" ? heldArt(item, slot, gear.rightHand) : CLOTHES[item];
    if (art) wear[slot] = art;
  }
  return wear;
}

/** The same key for gear that draws the same. */
export const wornKey = (gear: WornGear): string => WORN_SLOTS.map((slot) => gear[slot] ?? "").join("|");
