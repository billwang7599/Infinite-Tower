/**
 * How big a conversation is and where it stands: the box at the bottom, a bust standing on each end of it, and what's
 * left on either side for the chat and the notices. Both busts are framed alike, though the townspeople's pictures are
 * finer than your own drawing: each has as many of the screen's pixels to one of its own as makes their heads match.
 */
import { BUST_SIZE } from "../../gfx/portraits/busts.js";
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
/** The row your eyes are on, from the top, and the clear rows over your hair. */
const YOUR_EYES = 29.5, YOUR_HEADROOM = 6;
/** The columns your drawing keeps clear on the side you face, and how many it fills (your shoulders, the widest of you). */
const YOUR_FRONT = 6, YOUR_WIDTH = 65;
/** Yours goes no lower than this part of the frame to meet low eyes: you'd be all but gone behind the box. */
const LOWEST_SHARE = 0.12;
/** Yours fills the frame, or falls short of it by at most this part of a scale: a little big looks better than small. */
const SHORT_BY = 0.2;

interface Where {
  view: Size;
  pixelRatio: number;
  /** The open side panel's width as shown, or null. */
  panelWidthPx: number | null;
  /** The row their eyes are on. */
  eyeRow?: number;
}

/**
 * A picture's side as shown, and its corner's place in the frame, facing left as drawn. The frame is only a measure,
 * nothing you see: a picture may reach out of its sides, but what's under its foot is behind the box.
 */
export interface BustFit {
  sizePx: number;
  leftPx: number;
  topPx: number;
}

export interface BustsFit {
  /** The frame's side, the same for both. */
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
  const frame = scale * PORTRAIT_SIZE, each = Math.ceil(frame / BUST_SIZE - SHORT_BY), size = each * BUST_SIZE;
  // Your eyes level with theirs, as far as your hair and the frame's foot allow.
  const level = Math.round(eyeRow * scale - YOUR_EYES * each);
  const top = Math.max(frame - size, -YOUR_HEADROOM * each, Math.min(Math.floor(LOWEST_SHARE * frame), level));
  const px = (n: number) => n / pixelRatio;
  return {
    framePx: px(frame),
    them: { sizePx: px(frame), leftPx: 0, topPx: 0 },
    you: { sizePx: px(size), leftPx: px(Math.round((frame - YOUR_WIDTH * each) / 2) - YOUR_FRONT * each), topPx: px(top) },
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
