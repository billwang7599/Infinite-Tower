/**
 * How big a conversation is and where it stands: the box at the bottom, a bust standing on each end of it, and what's
 * left on either side for the chat and the notices.
 */
import { BUST_SIZE } from "../../gfx/portraits/busts.js";
import { CORE_CARD_LEFT_PX, CORE_CARD_WIDTH_PX, MARGIN_PX, type Size } from "../hud/layout.js";

/** Off the stage's bottom edge. */
export const DIALOGUE_BOTTOM_PX = 20;
/** From an end of the box to its bust, past the box's cut corner. */
export const BUST_INSET_PX = 24;
/** Of the height (people are drawn by it), kept clear between the two busts where there's room: you both stand there. */
const BETWEEN_SHARE = 0.44;
const BETWEEN_MIN_PX = 92;

const BUST_SHARE = 0.3;
const BUST_MOST_PX = 4 * BUST_SIZE;
const BOX_SHARE = 0.62;

interface Where {
  view: Size;
  pixelRatio: number;
  /** The open side panel's width as shown, or null. */
  panelWidthPx: number | null;
}

export interface DialogueFit {
  left: number;
  widthPx: number;
  /** A side of a bust: a whole number of the screen's own pixels to each of its. */
  bustPx: number;
}

export function fitDialogue({ view, pixelRatio, panelWidthPx }: Where): DialogueFit {
  const pastCard = CORE_CARD_LEFT_PX + CORE_CARD_WIDTH_PX + MARGIN_PX;
  const share = Math.min(view.width * BOX_SHARE, view.width - 2 * pastCard);
  const room = Math.min(view.height * BUST_SHARE, BUST_MOST_PX, (share - 2 * BUST_INSET_PX - BETWEEN_MIN_PX) / 2);
  const bustPx = (Math.max(1, Math.floor((room * pixelRatio) / BUST_SIZE)) * BUST_SIZE) / pixelRatio;
  const busts = 2 * (bustPx + BUST_INSET_PX);
  // An open panel takes from the space between the busts first.
  const besidePanel = panelWidthPx === null ? Infinity
    : Math.max(busts + BETWEEN_MIN_PX, view.width - panelWidthPx - 2 * MARGIN_PX - pastCard);
  const widthPx = Math.round(Math.min(share, busts + view.height * BETWEEN_SHARE, besidePanel));
  const middle = Math.round((view.width - widthPx) / 2);
  if (panelWidthPx === null) return { left: middle, widthPx, bustPx };
  // Beside the panel, but never over the core card.
  const beside = view.width - panelWidthPx - 2 * MARGIN_PX - widthPx;
  return { left: Math.min(middle, Math.max(pastCard, Math.floor(beside))), widthPx, bustPx };
}
