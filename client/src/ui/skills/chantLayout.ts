/**
 * Where the chant panel sits in a fight: in the lower third, above the foe's bar, so the crosshair and the locked foe
 * in the middle stay in sight while you build a skill. Shares are of the (at most 16:9) game screen.
 */
export const CHANT_LAYOUT = {
  /** Its highest edge: never above the lower third. */
  topShare: 2 / 3,
  /** Kept clear under it, for the foe's bar and name: this share of the screen, and never less than the px. */
  bottomShare: 0.13,
  /** The top of the foe's name over its bar (BattleHud's bottom-12, the bar and the name's line), and a little air. */
  bottomMinPx: 86,
  widthShare: 0.7,
  maxWidthPx: 760,
} as const;

/**
 * The fight's compact panel, in px: the component draws with these, so the fit worked out below is the one on screen.
 * One top row (the carousel, the search, the cost and Release), then the three kinds side by side, each a label
 * leading its word chips, wrapping.
 */
export const CHANT_SIZES = {
  padXPx: 12,
  padYPx: 4,
  topRowPx: 32,
  /** The carousel's word tiles, wider than tall so a long word fits on one line. */
  tileWidthPx: 52,
  tileHeightPx: 30,
  topGapPx: 4,
  labelWidthPx: 84,
  chipWidthPx: 68,
  chipHeightPx: 18,
  chipGapPx: 3,
  columnGapPx: 8,
} as const;

export interface Box { left: number; top: number; width: number; height: number }

/** The most room the panel takes on a `w` × `h` screen (px): it grows up from its bottom edge, to this height. */
export function chantBox(w: number, h: number): Box {
  const { topShare, widthShare, maxWidthPx } = CHANT_LAYOUT;
  const width = Math.min(maxWidthPx, w * widthShare), height = h * (1 - topShare) - chantBottom(h);
  return { left: (w - width) / 2, top: h * topShare, width, height };
}

/** What's kept clear under the panel (px) on a screen `h` tall. */
export const chantBottom = (h: number): number =>
  Math.max(CHANT_LAYOUT.bottomShare * h, CHANT_LAYOUT.bottomMinPx);

/** The same, as CSS for a box in the game screen. */
export const CHANT_BOTTOM_CSS = `max(${CHANT_LAYOUT.bottomShare * 100}%, ${CHANT_LAYOUT.bottomMinPx}px)`;

/** What a kind's column holds across (px): its label and every chip, in one long row. */
const need = (count: number) => CHANT_SIZES.labelWidthPx + count * (CHANT_SIZES.chipGapPx + CHANT_SIZES.chipWidthPx);

/** The three kinds' column widths (px) in `innerPx`: shared by what each holds (the grid's `fr`s are these needs). */
export function columnWidths(innerPx: number, counts: readonly number[]): number[] {
  const free = innerPx - (counts.length - 1) * CHANT_SIZES.columnGapPx, total = counts.reduce((s, n) => s + need(n), 0);
  return counts.map((n) => (free * need(n)) / total);
}

/** The grid's column template, matching columnWidths. */
export const columnTemplate = (counts: readonly number[]): string =>
  counts.map((n) => `minmax(0, ${need(n)}fr)`).join(" ");

/** Rows a column `widthPx` wide takes for its label and `count` chips, wrapping as flex-wrap does. */
export function chipRows(widthPx: number, count: number): number {
  const { labelWidthPx, chipWidthPx, chipGapPx } = CHANT_SIZES;
  let rows = 1, used: number = labelWidthPx;
  for (let i = 0; i < count; i++) {
    if (used + chipGapPx + chipWidthPx <= widthPx + 0.5) used += chipGapPx + chipWidthPx;
    else {
      rows++;
      used = chipWidthPx;
    }
  }
  return rows;
}

/** The panel's whole height (px) when `width` wide, listing `counts` words of each kind. */
export function chantHeight(width: number, counts: readonly number[]): number {
  const { padXPx, padYPx, topRowPx, topGapPx, chipHeightPx, chipGapPx } = CHANT_SIZES;
  const columns = columnWidths(width - 2 * padXPx, counts);
  const rows = Math.max(...columns.map((w, k) => chipRows(w, counts[k]!)));
  return 2 * padYPx + topRowPx + topGapPx + rows * chipHeightPx + (rows - 1) * chipGapPx;
}
