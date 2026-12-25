/** Fits the player's haircuts to the skull: every cut is drawn round one roomy head, then brought in to a crown's size. */
import type { Path } from "../canvas.js";
import type { Lock } from "../hair.js";
import { LIGHTS, PARTINGS } from "./player-crown.js";
import type { Fitted, HairStyle } from "./player-hair.js";

export interface Crown {
  /** The skull's outline over the top, from the far side to the back; no hair stands outside it above its widest. */
  dome: Path;
  /** How much of its reach past the face the hair keeps on each side, and of its height over the brow. */
  far: number;
  back: number;
  top: number;
  /** How wide the clumps beside the face stay. */
  wide: number;
  /** How far a tied tail comes in with the back of the head. */
  tail: number;
}

/** Between these the hair lies on the face, and stays where it is. */
const FACE = { far: 26, back: 42, brow: 21 };
/** Down beside the ear it holds on to there instead, coming in only behind it. */
const EAR = { back: 46.5, from: 18, to: 24 };
/** Where the back of the head is drawn, and so where `back` counts in full. */
const NAPE = 56;
/** Over these rows, below the jaw, it goes back to hanging as drawn. */
const HANGS = { from: 40, to: 54 };

type Move = (x: number, y: number) => readonly [number, number];

/** How far down from the first row to the second, 0 to 1. */
const along = (y: number, rows: { from: number; to: number }) => Math.min(1, Math.max(0, (y - rows.from) / (rows.to - rows.from)));

const toSkull = (crown: Crown): Move => (x, y) => {
  const from = FACE.back + (EAR.back - FACE.back) * along(y, EAR), most = (NAPE - FACE.back) * (1 - crown.back);
  const past = x < FACE.far ? (FACE.far - x) * (1 - crown.far) : x > from ? (from - x) * (most / (NAPE - from)) : 0;
  const held = 1 - along(y, HANGS);
  return [x + past * held, y < FACE.brow ? FACE.brow - (FACE.brow - y) * crown.top : y];
};

const points = (path: Path) => path.trim().split(/\s+/).map((word) => {
  const [x, y] = word.replace("!", "").split(",").map(Number) as [number, number];
  return { x, y, corner: word.endsWith("!") ? "!" : "" };
});

const movePath = (path: Path, move: Move): Path => points(path).map(({ x, y, corner }) => move(x, y).join() + corner).join(" ");

export function fitted(style: HairStyle, crown: Crown): Fitted {
  const move = toSkull(crown), path = (p: Path) => movePath(p, move);
  const all = (some: readonly Lock[]) => some.map((l) => {
    const middle = points(l.through)[1]!.x, beside = middle < FACE.far - 3 || middle > FACE.back + 2;
    return { ...l, through: path(l.through), wide: beside ? l.wide * crown.wide : l.wide };
  });
  const { falls, tail, strands } = style;
  return {
    ...style, dome: crown.dome, partings: PARTINGS.map(path), lights: LIGHTS.map(path),
    behind: all(style.behind), clumps: all(style.clumps), cap: path(style.cap), gaps: path(style.gaps),
    ...(falls && { falls: all(falls) }),
    ...(tail && { tail: {
      tie: [tail.tie[0] - crown.tail, tail.tie[1]],
      locks: tail.locks.map((l) => ({ ...l, through: movePath(l.through, (x, y) => [x - crown.tail, y]) })),
    } }),
    ...(strands && { strands: strands.map(path) }),
  };
}
