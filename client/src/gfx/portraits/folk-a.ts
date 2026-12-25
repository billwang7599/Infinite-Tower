/** Colours only these townspeople need (the other portraits' are in ramps.ts), outline to shine. */
import type { Ramp } from "../look/palette.js";
import type { Canvas, Mask } from "./canvas.js";

export const FOLK = {
  /** Fair skin that's out in all weathers, or over a stove. */
  ruddy: ["#6e2622", "#b4574a", "#dd8f7a", "#f6c6ab", "#fddcc4", "#fff0e2"],
  /** The captain's. */
  bronze: ["#45201a", "#7c412f", "#a3624a", "#c58a69", "#dba888", "#f0ccad"],
  steel: ["#171b26", "#353c4d", "#5b6579", "#8a95a8", "#bcc6d4", "#f3f7fb"],
  crimson: ["#2b0810", "#581120", "#8a1d30", "#b93343", "#db6060", "#f4b0a4"],
  soot: ["#0b0a10", "#17161e", "#24232d", "#34333f", "#4b4a58", "#72707f"],
  apron: ["#1f1112", "#42261d", "#66402b", "#8a5c3b", "#ae7f53", "#d8b082"],
} as const satisfies Record<string, Ramp>;

/**
 * Keeps a head of hair to a smooth outline down to a row: clumps that stand out from `dome` there are put back to what
 * was drawn `before` them, and what's left is outlined.
 */
export function trimToDome(c: Canvas, ramp: Ramp, hair: Mask, dome: Mask, before: readonly (string | null)[], toRow = 18): void {
  for (let i = 0; i < toRow * c.width; i++) if (hair[i] && !dome[i]) { hair[i] = 0; c.pixels[i] = before[i]!; }
  c.rim(hair, ramp[0]);
}
