import { fitsSlot, type Slot } from "@infinite-tower/shared";
import type { BagMouse } from "./bagMouse.js";

/**
 * While an item is dragged, how a gear slot shows: lit if the item could be worn there, dimmed if not, so the places
 * it can go stand out before it's over them. Null with nothing dragged. Strength and free hands are still the drop's
 * own check (the landing's green or red).
 */
export function slotWhileDragging(mouse: BagMouse, slot: Slot): "takes" | "refuses" | null {
  if (!mouse.drag) return null;
  return fitsSlot(mouse.drag.item, slot) ? "takes" : "refuses";
}
