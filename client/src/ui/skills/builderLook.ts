/** How the skill builder draws: its sizes, and each kind of word's look and name. */
import { ELEMENTS, FORMS, MODIFIERS, type Rejection, type WordKind } from "@infinite-tower/shared";
import { BOOK_SIZES } from "./bookLayout.js";
import { CHANT_SIZES, columnTemplate } from "./chantLayout.js";

/** The tiles on the chant's carousel: square in the skillbook, small and wide in a fight's compact panel. */
export const TILE = {
  full: { width: BOOK_SIZES.tilePx, height: BOOK_SIZES.tilePx },
  compact: { width: CHANT_SIZES.tileWidthPx, height: CHANT_SIZES.tileHeightPx },
} as const;
export const GAP_PX = 12;
/** The compact panel's columns are sized for every word of each kind, so they hold still as you learn or pick words. */
export const COLUMNS = columnTemplate([FORMS.length, ELEMENTS.length, MODIFIERS.length]);
export const CHIP = { width: CHANT_SIZES.chipWidthPx, height: CHANT_SIZES.chipHeightPx } as const;
export const PICKS = ["pick1", "pick2", "pick3", "pick4", "pick5", "pick6", "pick7", "pick8", "pick9"] as const;

export const KIND_LOOK: Record<WordKind, { border: string; fill: string; text: string }> = {
  form: { border: "border-cinnabar/80", fill: "bg-cinnabar/15", text: "text-cinnabar" },
  element: { border: "border-verdigris/70", fill: "bg-verdigris/15", text: "text-verdigris" },
  modifier: { border: "border-bone/60", fill: "bg-bone/12", text: "text-bone" },
};
export const KIND_NAME: Record<WordKind, string> = { form: "Form", element: "Element", modifier: "Modifier" };
export const WHY: Record<Rejection, string> = {
  "not-learned": "not learned", "no-chaining": "chaining needs a second Form", repeated: "already in",
  opposite: "its opposite is in", "doesnt-fit": "doesn't fit this Form",
};
