/**
 * How big a conversation is and where it stands: the box at the bottom, a bust standing on each end of it, and what's
 * left on either side for the chat and the notices. Both busts are drawn at one size and shown at one.
 */
import { PORTRAIT_SIZE, USUAL_EYE_ROW } from "../../gfx/portraits/pictures.js";
import { CORE_CARD_LEFT_PX, MARGIN_PX, type Size } from "../hud/layout.js";
import { coreCardWidthPx } from "../hud/vitals.js";

/** Off the stage's bottom edge. */
export const DIALOGUE_BOTTOM_PX = 20;
/** From an end of the box to its bust, past the box's cut corner. */
export const BUST_INSET_PX = 24;
/** Of the height, kept clear between the two busts, where the camera puts the two of you (modes/overworld/talkView.ts). */
export const BETWEEN_SHARE = 0.5;
/** Beside an open panel the busts may stand closer. */
const BETWEEN_MIN_PX = 92;

const BUST_SHARE = 0.36;
const MOST_SCALE_PX = 3 * PORTRAIT_SIZE;
/** The narrowest box that's still easy to read. */
const BOX_MIN_PX = 260;
/** The row your eyes are on, from the top. */
const YOUR_EYES = 55;
/** The columns your shoulders fill, from the first to past the last. */
const YOUR_SHOULDERS = [30, 112] as const;
/** Yours goes no lower than this part of the frame to meet low eyes: you'd be all but gone behind the box. */
const LOWEST_SHARE = 0.12;

interface Where {
  view: Size;
  pixelRatio: number;
  /** The open side panel's width as shown, or null. */
  panelWidthPx: number | null;
  /** The row their eyes are on. */
  eyeRow?: number;
}

/**
 * A picture's place in its frame, facing left as drawn; it's as big as the frame, which is only a measure, nothing you
 * see: a picture may reach out of its sides, but what's under its foot is behind the box.
 */
export interface BustFit {
  leftPx: number;
  topPx: number;
}

export interface BustsFit {
  /** The frame's side and each picture's, the same for both. */
  framePx: number;
  them: BustFit;
  you: BustFit;
}

export interface DialogueFit {
  left: number;
  widthPx: number;
  /** null: no room for them beside an open panel. */
  busts: BustsFit | null;
}

/** The frame holds the townsperson's picture at `scale` of the screen's own pixels to each of its. */
function fitBusts(scale: number, pixelRatio: number, eyeRow: number): BustsFit {
  const [from, to] = YOUR_SHOULDERS, px = (cells: number) => (cells * scale) / pixelRatio;
  // Your eyes level with theirs, as far as standing on the box allows.
  const top = Math.max(0, Math.min(Math.floor(LOWEST_SHARE * PORTRAIT_SIZE), eyeRow - YOUR_EYES));
  return {
    framePx: px(PORTRAIT_SIZE),
    them: { leftPx: 0, topPx: 0 },
    you: { leftPx: px((PORTRAIT_SIZE - from - to) / 2), topPx: px(top) },
  };
}

const taken = (busts: BustsFit) => 2 * (busts.framePx + BUST_INSET_PX);

export function fitDialogue({ view, pixelRatio, panelWidthPx, eyeRow = USUAL_EYE_ROW }: Where): DialogueFit {
  const pastCard = CORE_CARD_LEFT_PX + coreCardWidthPx(view.height) + MARGIN_PX;
  const room = panelWidthPx === null ? view.width - 2 * pastCard : view.width - panelWidthPx - 2 * MARGIN_PX - pastCard;
  const between = panelWidthPx === null ? view.height * BETWEEN_SHARE : BETWEEN_MIN_PX;
  const tallest = Math.min(view.height * BUST_SHARE, MOST_SCALE_PX);
  const widest = (room - 2 * BUST_INSET_PX - between) / 2;
  let scale = Math.floor((Math.min(tallest, widest) * pixelRatio) / PORTRAIT_SIZE);
  // With no panel to blame they're always there: a very small window's stand closer.
  if (panelWidthPx === null) scale = Math.max(1, scale);
  if (scale < 1) {
    // Only the words, over the core card if even they would be squeezed.
    const left = room >= BOX_MIN_PX ? pastCard : CORE_CARD_LEFT_PX;
    return { left, widthPx: Math.round(Math.max(BOX_MIN_PX, room + pastCard - left)), busts: null };
  }
  const busts = fitBusts(scale, pixelRatio, eyeRow);
  const widthPx = Math.round(Math.min(room, taken(busts) + view.height * BETWEEN_SHARE));
  const middle = Math.round((view.width - widthPx) / 2);
  if (panelWidthPx === null) return { left: middle, widthPx, busts };
  return { left: Math.min(middle, Math.floor(pastCard + room - widthPx)), widthPx, busts };
}
