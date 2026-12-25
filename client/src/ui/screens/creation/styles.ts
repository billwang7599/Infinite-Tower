/** Class strings for the creation screen, which is dark on white (the rest of the UI is light on dark). */

/** Its content as designed (px): the soul over the two sheets, a little air included; the page's sides are padded. */
const DESIGNED = { width: 960, height: 660, padding: 64 };

/** How large the screen is drawn in a `width` × `height` window: as designed up to 1920 × 1080, growing with it past
 * that (as far as its height has room for), so it isn't a small island on a big monitor, and shrunk to fit a small one. */
export function creationScale({ width, height }: { width: number; height: number }): number {
  const fits = Math.min((width - DESIGNED.padding) / DESIGNED.width, height / DESIGNED.height);
  return fits < 1 ? fits : Math.max(1, Math.min(width / 1920, height / 820));
}

/** The System's window and the panel: white, a thin border, a soft shadow. */
export const SHEET =
  "rounded-[3px] border border-ink/25 bg-white/90 shadow-[0_18px_50px_-20px_#23252e66]";

/** A small spaced-out caps label. */
export const CAPS = "text-[13px] font-semibold tracking-[0.16em] text-ink/75 uppercase";

const BUTTON_BASE =
  "cursor-pointer rounded-[2px] border px-6 py-2.5 text-[15px] font-semibold tracking-[0.12em] transition-colors "
  + "disabled:cursor-default disabled:opacity-35 focus-visible:outline-2 focus-visible:outline-offset-2 "
  + "focus-visible:outline-ink";

export const BUTTON = {
  primary: `${BUTTON_BASE} border-gilt-deep bg-gilt-deep text-white enabled:hover:border-ink enabled:hover:bg-ink`,
  plain: `${BUTTON_BASE} border-ink/45 bg-white text-ink enabled:hover:border-ink enabled:hover:bg-ink/6`,
};
