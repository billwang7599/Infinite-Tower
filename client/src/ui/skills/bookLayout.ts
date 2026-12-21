import { ELEMENTS, FORMS, MODIFIERS } from "@infinite-tower/shared";

/**
 * The full-size skillbook's sizes, in px: the screen draws with these, so the fit worked out here is the one on screen.
 * From the top: the head, the pages, the carousel with the search beside it, the three kinds' word lists side by side,
 * and a foot holding the cost and Write.
 */
export const BOOK_SIZES = {
  padYPx: 16,
  headPx: 36,
  headGapPx: 8,
  pageRowPx: 48,
  pagesGapPx: 12,
  /** The carousel's row: its square tiles and a little air. */
  carouselPx: 68,
  tilePx: 64,
  bodyGapPx: 12,
  kindLabelPx: 26,
  wordRowPx: 24,
  wordGapPx: 4,
  footGapPx: 12,
  footPx: 36,
  /** Kept clear above and below the book. */
  screenMarginPx: 16,
} as const;

/** The word lists' height: room for every word of the longest kind, so the book holds still as you learn words. */
export function wordsHeight(): number {
  const { kindLabelPx, wordRowPx, wordGapPx } = BOOK_SIZES;
  return kindLabelPx + Math.max(FORMS.length, ELEMENTS.length, MODIFIERS.length) * (wordRowPx + wordGapPx);
}

/** The book's whole height (px): the same however many words are known. */
export function bookHeight(): number {
  const s = BOOK_SIZES;
  return 2 * s.padYPx + s.headPx + s.headGapPx + s.pageRowPx + s.pagesGapPx + s.carouselPx + s.bodyGapPx
    + wordsHeight() + s.footGapPx + s.footPx;
}

/** Whether the book fits a game screen `h` tall, margins included, without scrolling. */
export const bookFits = (h: number): boolean =>
  bookHeight() + 2 * BOOK_SIZES.screenMarginPx <= h;
