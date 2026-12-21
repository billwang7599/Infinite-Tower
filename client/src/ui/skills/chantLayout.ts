/**
 * Where the chant panel sits in a fight: in the lower third, above the foe's bar, so the crosshair and the locked foe
 * in the middle stay in sight while you build a skill. Shares are of the (at most 16:9) game screen.
 */
export const CHANT_LAYOUT = {
  /** Its highest edge: never above the lower third. */
  topShare: 2 / 3,
  /** Kept clear under it, for the foe's bar and name. */
  bottomShare: 0.13,
  widthShare: 0.7,
  maxWidthPx: 760,
} as const;

export interface Box { left: number; top: number; width: number; height: number }

/** The most room the panel takes on a `w` × `h` screen (px): it grows up from its bottom edge, to this height. */
export function chantBox(w: number, h: number): Box {
  const { topShare, bottomShare, widthShare, maxWidthPx } = CHANT_LAYOUT;
  const width = Math.min(maxWidthPx, w * widthShare), height = h * (1 - topShare - bottomShare);
  return { left: (w - width) / 2, top: h * topShare, width, height };
}
