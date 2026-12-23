import { FOCUS_RING as RING, LABEL } from "../../components/styles.js";

/** The settings screen's rows: a label on the left, its controls on the right. */
export const SETTING_ROW = "flex min-h-14 items-center justify-between gap-6 border-b border-bone/8 py-2.5";
/** A row with no hint under its label (a key binding): shorter, so long lists scan quickly. */
export const SETTING_ROW_TIGHT = "flex min-h-11 items-center justify-between gap-6 border-b border-bone/8 py-1.5";
export const SETTING_LABEL = "text-[15px] font-normal text-bone";
export const SECTION_TITLE = LABEL;
export const FOCUS_RING = RING;
