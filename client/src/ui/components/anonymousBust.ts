/**
 * The anonymous picture's shape (AnonymousPicture.tsx): a cameo, a head over a pair of shoulders, apart, cut off by
 * a round medallion in the middle of a square.
 */
export const BUST_VIEW = 64;

/** The medallion the bust is cut into, and the thin ring around it. */
export const MEDALLION = { cx: 32, cy: 32, r: 24, ringR: 26.5 };

const HEAD = { cx: 32, cy: 27, rx: 7.2, ry: 8.4 };
const SHOULDERS = { top: 39, left: 15, right: 49 };

const ellipse = ({ cx, cy, rx, ry }: typeof HEAD) =>
  `M ${cx - rx} ${cy} a ${rx} ${ry} 0 1 0 ${2 * rx} 0 a ${rx} ${ry} 0 1 0 ${-2 * rx} 0 Z`;

const shoulders = ({ top, left, right }: typeof SHOULDERS) => {
  const mid = (left + right) / 2, b = BUST_VIEW;
  return `M ${left} ${b} C ${left} ${top + 8} ${left + 7} ${top} ${mid} ${top} `
    + `C ${right - 7} ${top} ${right} ${top + 8} ${right} ${b} Z`;
};

export const BUST_PATH = `${ellipse(HEAD)} ${shoulders(SHOULDERS)}`;

/** The gap between chin and shoulders, in view units: the two read as one figure but never touch. */
export const NECK_GAP = SHOULDERS.top - (HEAD.cy + HEAD.ry);

/** Room between the head's top and the medallion's rim, in view units. */
export const HEADROOM = HEAD.cy - HEAD.ry - (MEDALLION.cy - MEDALLION.r);
