/**
 * Eyes, brows and nose for a head turned three-quarters, to the proportions measured on the reference and the player.
 * The eyes are always drawn together, so they stay a pair: on one tilted line, the far one a pixel narrower, with the
 * same lid, iris and gaze, and the face's own edge showing outside it. The nose is a few pixels of shade, never a shape.
 */
import type { Ramp } from "../look/palette.js";
import type { Canvas } from "./canvas.js";

/** Where the near eye's white starts and its first open row; the far eye is that much across and lower. */
export const EYE_LINE = { x: 32, y: 27, across: 10, tilt: 3 } as const;

/** The near and far eye: `k` lash, `K` its soft end, `e` the face's edge; the row of the first white is `open`. */
const LIDS = {
  /** Wide open. */
  round: {
    open: 3,
    near: ["..qrrrr..", "..kkkkk..", ".kkkkkkkk", "K.sddwdkk", "..wdpddk.", "..wipdir.", "..wilLir.", "...lLLq..", "...qrr..."],
    far: [".rrr..", ".kkkk.", "kkkkkK", "esdwdK", "ewdpdq", "ewilLq", "..LLq.", "..rr.."],
  },
  /** Open under a tinted lid, the lashes long. */
  soft: {
    open: 3,
    near: ["..KKKKK..", ".KkkkkkK.", ".kkkkkkkk", "k.sdwddkk", "..wdpddr.", "..wilLir.", "...lLLq..", "...qrr..."],
    far: [".KKK..", "KkkkK.", "kkkkkk", "esdwdK", "ewdpdq", "ewlLLq", "..rrq."],
  },
  /** Level and steady: a grown-up's, lower. */
  level: {
    open: 2,
    near: ["..rrrrrr.", ".kkkkkkkk", "K.sdwddkK", "..wdpddr.", "...ilLr..", "...qrrq.."],
    far: [".rrrr.", "kkkkkK", "esdwdK", "ewdpdq", "..lLq.", "..rr.."],
  },
  /** Old lids, half down over the iris. */
  heavy: {
    open: 3,
    near: ["..rrrrrr.", ".qqqqqqqr", ".kkkkkkkk", "..sdpwdkr", "..wilLir.", "...rrrr.."],
    far: [".rrrr.", ".qqqqr", "kkkkkK", "esdpwK", "ewilLq", "..rrr."],
  },
} as const;

/** From the row two above the lids; the inner end is the near one's left and the far one's right. */
const BROWS = {
  thin: { near: ["..bbbbb..", "........."], far: ["..bbb.", "......"] },
  arched: { near: ["...bbbb..", ".bb....b."], far: [".bbb..", "b...b."] },
  straight: { near: ["..bbbbbb.", ".BBBBBBBB"], far: [".bbbb.", "BBBBBB"] },
  stern: { near: ["....bbbb.", ".BBBBBBBB", ".BBB....."], far: ["bbb...", "BBBBBB", "...BBB"] },
  bushy: { near: ["..bbbbbb.", ".bbbbbbbb", ".B.BB..BB"], far: [".bbbb.", "bbbbbb", "B.BB.B"] },
  worried: { near: [".bbb.....", ".BBBBBb..", ".....BBB."], far: ["...bb.", ".bBBB.", "BB...."] },
} as const;

const NOSES = {
  small: ["q..", "...", ".r."],
  soft: ["q..", "q..", ".r."],
  straight: ["q..", "q..", ".q.", "..r"],
  strong: ["q...", "q...", ".q..", ".qr.", "rr.."],
} as const;

export interface Features {
  lids: keyof typeof LIDS;
  brows: keyof typeof BROWS;
  nose: keyof typeof NOSES;
  iris: Ramp;
  skin: Ramp;
  /** The face's strong outline. */
  line: string;
  lash: string;
  /** The lash's soft ends, and a tinted lid. */
  lid?: string;
  /** The brows' light and dark. */
  brow: readonly [light: string, dark: string];
  white?: string;
  shade?: string;
  /** The near eye and brow further across, for a broader face; and the near brow up. */
  dx?: number;
  lift?: number;
}

export function drawFeatures(c: Canvas, f: Features): void {
  const { skin, iris, dx = 0, lift = 0 } = f, { across, tilt } = EYE_LINE, x = EYE_LINE.x, y = EYE_LINE.y;
  const key = {
    k: f.lash, K: f.lid ?? skin[0], w: f.white ?? "#ffffff", s: f.shade ?? "#c9cfdf", e: f.line, r: skin[1], q: skin[2],
    p: iris[0], d: iris[1], i: iris[2], l: iris[3], L: iris[4], b: f.brow[0], B: f.brow[1],
  };
  const lids = LIDS[f.lids], brows = BROWS[f.brows];
  c.stamp(x - 2 + dx, y - 6 - lift, brows.near, key);
  // On the forehead's own edge, a pixel in from the eye's.
  c.stamp(x - across, y - 6 + tilt, brows.far, key);
  c.stamp(x - 2 + dx, y - lids.open, lids.near, key);
  c.stamp(x - across - 1, y - lids.open + tilt, lids.far, key);
  c.stamp(x - 7, y + 6, NOSES[f.nose], key);
}
