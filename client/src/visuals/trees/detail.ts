/**
 * How finely a tree is drawn by how far off it is: every leaf cluster near you, fewer and bigger ones further on, a
 * picture beyond. Two of them share the pixels over a short band, screen-door, so none ever pops.
 */
import { quality, type ByTier } from "../quality.js";

export type Detail = "full" | "mid" | "far";

/** From where (tiles from the eye) the middling and the far trees stand in, and how wide each change-over is. */
export interface Reaches { mid: number; far: number; band: number }

const REACHES: ByTier<Reaches> = {
  low: { mid: 0, far: 11, band: 2 },
  medium: { mid: 6, far: 20, band: 2.5 },
  high: { mid: 11, far: 30, band: 3 },
  ultra: { mid: 18, far: 40, band: 4 },
};

export const reaches = (): Reaches => quality.pick(REACHES);

/** Where a detail is drawn: from nothing at `in` to whole at `whole`, and from whole at `out` to nothing at `gone`. */
export interface Span { in: number; whole: number; out: number; gone: number }

const NEVER = -10, ALWAYS = 1e6;

export function spanOf(detail: Detail, { mid, far, band }: Reaches): Span {
  const from = detail === "full" ? NEVER : detail === "mid" ? mid : far, to = detail === "full" ? mid : detail === "mid" ? far : ALWAYS;
  return {
    in: from > 0 ? from - band : NEVER - 1, whole: from > 0 ? from : NEVER,
    out: to <= 0 ? NEVER - 2 : to === ALWAYS ? ALWAYS : to - band, gone: to <= 0 ? NEVER - 1 : to === ALWAYS ? ALWAYS + 1 : to,
  };
}

/** How much of the way from the eye to the walker is kept clear of leaves, and how far at most: in a wood the camera's
 * often inside a crown. */
const CLEAR = { share: 0.6, mostTiles: 6 };

export const clearTiles = (eyeToWalker: number): number => Math.min(CLEAR.mostTiles, eyeToWalker * CLEAR.share);

/** Drawn whole however far off: a tree whose detail never changes. */
export const EVERYWHERE: Span = { in: NEVER - 1, whole: NEVER, out: ALWAYS, gone: ALWAYS + 1 };

/** Whether any of a tree `dist` off is drawn at a detail. */
export const drawnAt = (dist: number, s: Span): boolean => dist > s.in && dist < s.gone;
