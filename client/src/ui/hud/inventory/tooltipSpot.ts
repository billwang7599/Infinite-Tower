import type { Cell } from "@infinite-tower/shared";

/** About the tallest tooltip (a long name, what it does, and the comparison), in the panel's own pixels. */
export const TOOLTIP_ROOM_PX = 220;

interface TooltipSpot { left?: number; right?: number; top?: number; bottom?: number }

/**
 * Where the tooltip hangs off the pointer, inside a `panel`: toward the panel's middle, and under the pointer unless
 * what's left of the window below it (`roomBelowPx`) is too short, then over it.
 */
export function tooltipSpot(at: Cell, panel: { width: number; height: number }, roomBelowPx: number): TooltipSpot {
  const side = at.x > panel.width / 2 ? { right: panel.width - at.x } : { left: at.x };
  return roomBelowPx < TOOLTIP_ROOM_PX ? { ...side, bottom: panel.height - at.y + 12 } : { ...side, top: at.y + 20 };
}
