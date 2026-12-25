/**
 * Where the stack of notices goes (Notices.tsx): a corner, never the middle of the screen or the Interact prompt.
 * Bottom right as a rule; with a side panel open (it stands on the right), beside the panel if there's room short of
 * the middle, else in the top-left corner under the name and bars. While someone's talking it keeps clear of them too:
 * beside the conversation, or in the top-right corner under the buttons.
 */
import { REST_BUTTON_BOTTOM_PX, REST_BUTTON_HEIGHT_PX, statusOf, TOP_RIGHT, type Size } from "../hud/layout.js";

const MARGIN_PX = 16;
export const NOTICE_WIDTH_PX = 320;
/** Narrower than this, a notice is a sliver of broken words. */
export const NOTICE_MIN_WIDTH_PX = 208;
/** Half the width kept clear about the screen's middle: the Interact prompt, and the fight or the character. */
export const PROMPT_CLEAR_HALF_PX = 180;

export interface NoticesAt {
  corner: "bottomRight" | "topLeft" | "topRight";
  right?: number;
  bottom?: number;
  left?: number;
  top?: number;
  widthPx: number;
}

interface Where {
  view: Size;
  /** The open side panel's width as shown, or null. */
  panelWidthPx: number | null;
  /** The Interact prompt is up (bottom centre). */
  promptUp: boolean;
  /** The right end of the conversation on screen, or null. */
  talkRightPx: number | null;
}

export function placeNotices({ view, panelWidthPx, promptUp, talkRightPx }: Where): NoticesAt {
  const bottom = promptUp ? REST_BUTTON_BOTTOM_PX + REST_BUTTON_HEIGHT_PX + MARGIN_PX : MARGIN_PX;
  if (panelWidthPx === null && talkRightPx !== null) {
    const room = view.width - talkRightPx - 2 * MARGIN_PX;
    return room >= NOTICE_MIN_WIDTH_PX
      ? { corner: "bottomRight", right: MARGIN_PX, bottom, widthPx: Math.min(NOTICE_WIDTH_PX, room) }
      : { corner: "topRight", right: MARGIN_PX, top: TOP_RIGHT.bottom + MARGIN_PX / 2, widthPx: NOTICE_WIDTH_PX };
  }
  if (panelWidthPx === null) {
    return { corner: "bottomRight", right: MARGIN_PX, bottom, widthPx: NOTICE_WIDTH_PX };
  }
  const panelLeft = view.width - MARGIN_PX - panelWidthPx;
  const middleLeft = view.width / 2 - PROMPT_CLEAR_HALF_PX, middleRight = view.width / 2 + PROMPT_CLEAR_HALF_PX;
  const beside = Math.min(NOTICE_WIDTH_PX, panelLeft - MARGIN_PX - middleRight);
  const topLeft = Math.min(NOTICE_WIDTH_PX, panelLeft - 2 * MARGIN_PX, middleLeft - MARGIN_PX);
  const besideAt: NoticesAt = { corner: "bottomRight", right: view.width - panelLeft + MARGIN_PX, bottom, widthPx: beside };
  const topLeftAt: NoticesAt = {
    corner: "topLeft", left: MARGIN_PX, top: statusOf(view).bottom + MARGIN_PX / 2, widthPx: topLeft,
  };
  if (talkRightPx === null && beside >= NOTICE_MIN_WIDTH_PX) return besideAt;
  if (topLeft >= NOTICE_MIN_WIDTH_PX) return topLeftAt;
  return { ...topLeftAt, widthPx: NOTICE_MIN_WIDTH_PX };
}
