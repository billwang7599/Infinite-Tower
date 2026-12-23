/** The anonymous picture's shape (AnonymousPicture.tsx): a head over a pair of shoulders, apart, on a square. */
export const BUST_VIEW = 64;

const HEAD = { cx: 32, cy: 25, rx: 9, ry: 10.5 };
const SHOULDERS = { top: 39.5, left: 9, right: 55 };

const ellipse = ({ cx, cy, rx, ry }: typeof HEAD) =>
  `M ${cx - rx} ${cy} a ${rx} ${ry} 0 1 0 ${2 * rx} 0 a ${rx} ${ry} 0 1 0 ${-2 * rx} 0 Z`;

const shoulders = ({ top, left, right }: typeof SHOULDERS) => {
  const mid = (left + right) / 2, b = BUST_VIEW;
  return `M ${left} ${b} C ${left} ${top + 9.5} ${left + 10} ${top} ${mid} ${top} `
    + `C ${right - 10} ${top} ${right} ${top + 9.5} ${right} ${b} Z`;
};

export const BUST_PATH = `${ellipse(HEAD)} ${shoulders(SHOULDERS)}`;

/** The gap between chin and shoulders, in view units: the two read as one figure but never touch. */
export const NECK_GAP = SHOULDERS.top - (HEAD.cy + HEAD.ry);
