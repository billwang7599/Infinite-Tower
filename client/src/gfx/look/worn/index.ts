/** What a player wears (shared's WornGear, as the server sends it), as wear for the overworld's chibi. */
import { WORN_SLOTS, type WornGear } from "@infinite-tower/shared";
import type { Art } from "../art.js";
import { STARTER_CLOTHES, type Wear } from "../outfit.js";
import { CLOTHES, FAR_HIP } from "./clothes.js";

export { CLOTHES } from "./clothes.js";

/**
 * Over the starter clothes, in WORN_SLOTS' order; anything with no drawing yet is left off. `mirrored`: for a quarter
 * view (drawn turned to the left) that will be flipped to the right, so what's on the left hip still is.
 */
export function wornWear(gear: WornGear, mirrored = false): Wear {
  const wear: Record<string, Art> = { ...STARTER_CLOTHES };
  for (const slot of WORN_SLOTS) {
    const item = gear[slot], art = item && ((mirrored && slot === "hip" && FAR_HIP[item]) || CLOTHES[item]);
    if (art) wear[slot] = art;
  }
  return wear;
}

/** Whether it looks different from the left and the right. */
export const lopsided = (gear: WornGear): boolean => !!gear.hip;

/** The same key for gear that draws the same. */
export const wornKey = (gear: WornGear): string => WORN_SLOTS.map((slot) => gear[slot] ?? "").join("|");
