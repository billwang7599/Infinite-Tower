/**
 * The battle sprite's hair from the front, for its head scaled up from the chibi's (frontHead, battle.ts): drawn from
 * shapes, a back mass, a crown and pointed locks over it, so it takes the scaling. Lit like hair/back.ts.
 */
import { ink } from "../art.js";
import { frontHead, onFrontHead } from "../battle.js";
import {
  BASE, DEEP, LIGHT, SHADOW, SHINE, both, ellipse, minus, rect, shift, symmetric, taper, underside, union,
  type Mask, type Pen, type Point,
} from "../pixels.js";

const C = 32;
const lock = taper;
/** A lock and its mirror image. */
const pair = (root: Point, tip: Point, w: number, bend = 0): Mask =>
  union(lock(root, tip, w, bend), lock([C - root[0], root[1]], [C - tip[0], tip[1]], w, -bend));

interface Style {
  /** Behind the head and body (hairBack). */
  back?: Mask;
  crown: Mask;
  /** Later locks lie over earlier ones. */
  locks: readonly Mask[];
  /** A tie in the accent color, over the locks. */
  tie?: Mask;
}

/** The shine band round the crown: between two ellipses, above row `belowY`, lit left of column `litBefore`. */
interface ShineBand {
  outer: Mask;
  inner: Mask;
  belowY: number;
  litBefore: number;
}

const BAND: ShineBand = {
  outer: ellipse(16, 11, 7, 6), inner: ellipse(16, 11.6, 5.4, 4.6), belowY: 8, litBefore: 21,
};
/** The top of the head down to row `bottom`. */
const crownTo = (bottom: number): Mask => both(ellipse(16, 10.6, 9, 8.4), (_x, y) => y <= bottom);

/** The index of the topmost lock covering a pixel, or -1. */
const topLock = (locks: readonly Mask[], x: number, y: number): number => {
  for (let i = locks.length - 1; i >= 0; i--) if (locks[i]!(x, y)) return i;
  return -1;
};

function scaled(style: Style, head: Point): Style {
  const big = (mask: Mask) => frontHead(mask, head);
  return {
    back: style.back && big(style.back), crown: big(style.crown), locks: style.locks.map(big),
    tie: style.tie && big(style.tie),
  };
}

/** The mass behind the head and body. */
export function drawBattleBehindHead(pen: Pen, style: Style, head: Point): void {
  const { back } = scaled(style, head);
  if (!back) return;
  pen.fill(back, ink("hair", SHADOW));
  pen.shade(underside(back, 3), DEEP);
}

/** The top of the head: scaled up, a gap between the crown and a lock would show the scalp. */
const SCALP = both(ellipse(16, 11, 8.2, 7.6), (_x, y) => y <= 8);

/** The crown and locks, over the head. */
export function drawBattleFront(pen: Pen, style: Style, head: Point): void {
  const big = (mask: Mask) => frontHead(mask, head);
  const { crown, locks, tie } = scaled(style, head);
  const outer = big(BAND.outer), inner = big(BAND.inner);
  const [litBefore, belowY] = onFrontHead([BAND.litBefore, BAND.belowY], head);
  pen.fill(big(SCALP), ink("hair", DEEP));
  const front = union(crown, ...locks);
  pen.castShadow(shift(front, 0, 1), "skin");
  pen.fill(front, ink("hair", BASE));
  pen.shade(underside(front, 4), SHADOW);
  pen.shade((x, y) => front(x, y) && !front(x + 3, y), SHADOW);
  // Where one lock lies over another, its edge is a dark strand line.
  pen.shade((x, y) => {
    if (crown(x, y)) return false;
    const top = topLock(locks, x, y);
    if (top < 0) return false;
    const around = [topLock(locks, x - 1, y), topLock(locks, x + 1, y), topLock(locks, x, y + 1)];
    return around.some((l) => l >= 0 && l < top);
  }, DEEP);
  const zig = (x: number) => Math.abs((x % 2) - 1);
  const band = both(minus(outer, (x, y) => inner(x, y - zig(x))), (_x, y) => y < belowY);
  pen.shade((x, y) => band(x, y) && x < litBefore, LIGHT);
  pen.shade((x, y) => band(x, y) && x < litBefore - 5 && !band(x, y + 1) && zig(x) === 1, SHINE);
  if (tie) {
    pen.fill(tie, ink("accent", BASE));
    pen.shade(underside(tie, 1), SHADOW);
  }
}

export const BATTLE_FRONT_HAIR = {
  short: {
    back: symmetric([[16, 2], [10, 3], [7, 7], [6.6, 12], [7.5, 17], [16, 17]], C),
    crown: crownTo(7),
    locks: [
      lock([9, 6], [7.5, 16], 5, -0.5), lock([23, 6], [24.5, 16], 5, 0.5), lock([20, 5], [21, 13.5], 5),
      lock([12, 5], [10.5, 13.5], 5), lock([16, 5], [15, 13], 5),
    ],
  },
  bob: {
    back: symmetric([[16, 2], [10, 3], [6.5, 8], [6, 14], [6.5, 20], [9, 21.5], [16, 21]], C),
    crown: union(crownTo(8), rect(8, 6, 23, 11)),
    locks: [pair([8.5, 8], [9.5, 21], 4.5, 0.5)],
  },
  long: {
    back: symmetric([[16, 2], [10, 3], [6.5, 8], [6, 16], [5.5, 26], [7, 28], [16, 28]], C),
    crown: crownTo(6),
    locks: [pair([8.5, 8], [8, 27], 3.5, 0.6), pair([15.5, 4], [10, 14], 6, 0.6)],
  },
  ponytail: {
    back: union(
      symmetric([[16, 2], [10, 3], [7, 7], [6.8, 12], [8, 16], [16, 16]], C), lock([20, 3], [27.5, 19], 11, 2),
    ),
    crown: crownTo(7),
    locks: [
      lock([10, 5], [8, 15], 5, -0.5), lock([23, 6], [24, 14], 4.5, 0.4), lock([18, 4], [16, 12.5], 6, -0.8),
      lock([14, 4], [11, 13], 6, -0.8),
    ],
  },
} as const satisfies Record<string, Style>;
