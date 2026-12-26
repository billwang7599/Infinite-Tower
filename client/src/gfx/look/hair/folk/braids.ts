/** Townspeople's braids. */
import type { ChibiCut } from "../chibi.js";
import { CROWNS } from "../crowns.js";

const { straight, turned } = CROWNS;
const blank = (rows: number) => Array<string>(rows).fill("");

/**
 * Parted in the middle, close to the head and over the ears, into one braid that hangs as a low tail does: a shade
 * lighter than the head, so black hair shows on a dark coat.
 */
const plaitAt = (column: number, row: number, turns: number) => {
  const plait = Array.from({ length: turns }, () => ["blll", "bllb", ".dd."]).flat().slice(0, -1);
  return [...blank(row), ...[...plait, ".TT.", ".bs."].map((line) => ".".repeat(column) + line)];
};
export const BRAID = {
  front: {
    over: [
      ...straight,
      "..bbbbbbbbbbbbbsss..",
      "..bbbbbb..bbbbbsss..",
      "..bbbb......bbbbss..",
      "..bbb..........bss..",
      "..bb............ss..",
      "..bb............ss..",
      "..bb............ss..",
      "..bb...........bss..",
      "...bb.........bbs...",
    ],
    tail: plaitAt(14, 14, 2),
  },
  frontQuarter: {
    over: [
      ...turned,
      "..bbbbbbbbbbbbbbsss.",
      "..bbbb..bbbbbbbbsss.",
      "..bb......bbbbbbsss.",
      "..b.........bbbbsss.",
      "..b.........bbbbsss.",
      "............bbbbsss.",
      "............bbbbsss.",
      "............bbbbsss.",
      "............bbbsss..",
      ".............bsss...",
    ],
    tail: plaitAt(13, 13, 2),
  },
  side: {
    over: [
      ...turned,
      "..bbbbbbbbbbbbbbsss.",
      "...bbb.bbbbbbbbbsss.",
      ".......bbbbbbbbbsss.",
      ".........bbbbbbbsss.",
      "..........bbbbbbsss.",
      "..........bbbbbbsss.",
      "..........bbbbbbsss.",
      "...........bbbbbsss.",
      "............bbbsss..",
      ".............bbss...",
    ],
    tail: plaitAt(13, 13, 2),
  },
  backQuarter: {
    over: [
      ...turned,
      "..bbbbbbbbbbbbbbsss.",
      "..bbbbbbbbbbbbbbsss.",
      "..bbbbbbbbbbbbbbsss.",
      "..bbbbbbbbbbbbbbsss.",
      "..bbbbbbbbbbbbbbsss.",
      "..bbbbbbbbbbbbbbsss.",
      "...bbbbbbbbbbbbsss..",
      "....bbbbbbbbbbbsss..",
      "......bbbbbbbbsss...",
      "........bbbbbbss....",
    ],
    tail: plaitAt(12, 13, 3),
  },
  back: {
    over: [
      ...straight,
      "..bbbbbbbbbbbbbsss..",
      "..bbbbbbbbbbbbbsss..",
      "..bbbbbbbbbbbbbsss..",
      "..bbbbbbbbbbbbbsss..",
      "..bbbbbbbbbbbbbsss..",
      "..bbbbbbbbbbbbbsss..",
      "...bbbbbbbbbbbsss...",
      "....bbbbbbbbbsss....",
      "......bbbbbbss......",
      ".......bbbbss.......",
    ],
    tail: plaitAt(8, 13, 3),
  },
} as const satisfies ChibiCut;

/** The same braid under a straight fringe cut to the brows. */
export const FRINGED_BRAID = {
  front: {
    ...BRAID.front,
    over: [
      ...straight,
      "..bbbbbbbbbbbbbsss..",
      "..bbbbbbbbbbbbbsss..",
      "..bbbb.bbb.bbb.bss..",
      "..bb............ss..",
      "..bb............ss..",
      "..bb............ss..",
      "..bb............ss..",
      "..bb...........bss..",
      "...bb.........bbs...",
    ],
  },
  frontQuarter: {
    ...BRAID.frontQuarter,
    over: [
      ...turned,
      "..bbbbbbbbbbbbbbsss.",
      "..bbbbbbbbbbbbbbsss.",
      "..bb.bbb.bbbbbbbsss.",
      "..b.........bbbbsss.",
      "..b.........bbbbsss.",
      "............bbbbsss.",
      "............bbbbsss.",
      "............bbbbsss.",
      "............bbbsss..",
      ".............bsss...",
    ],
  },
  side: {
    ...BRAID.side,
    over: [
      ...turned,
      "..bbbbbbbbbbbbbbsss.",
      "..bbbbbbbbbbbbbbsss.",
      "...bb.bb.bbbbbbbsss.",
      "..........bbbbbbsss.",
      "..........bbbbbbsss.",
      "..........bbbbbbsss.",
      "..........bbbbbbsss.",
      "...........bbbbbsss.",
      "............bbbsss..",
      ".............bbss...",
    ],
  },
  backQuarter: BRAID.backQuarter,
  back: BRAID.back,
} as const satisfies ChibiCut;
