/**
 * Haircuts only townspeople have, so their chibis match their portraits: drawn like the players' (chibi.ts) and on the
 * same crown. In fights they wear the player's cut their look names: nothing here has a battle picture.
 */
import type { Art } from "../art.js";
import { hairArt, type ChibiCut } from "./chibi.js";
import { CROWNS } from "./crowns.js";
import { PONYTAIL } from "./ponytail.js";

const { straight, turned } = CROWNS;
const blank = (rows: number) => Array<string>(rows).fill("");

/** Clipped close, no fringe: a straight hairline high on the brow, the ears and the nape bare. */
const CROPPED = {
  front: {
    ears: true,
    over: [
      ...straight,
      "..bbbb.bbbbb.bbsss..",
      "..bbb..........sss..",
      "..bb............ss..",
      "..b..............s..",
    ],
  },
  frontQuarter: {
    over: [
      ...turned,
      "..bbbb.bbbb.bbbbsss.",
      "..b.........bbbbsss.",
      "............bbbbsss.",
      "............bb.bsss.",
      ".............b..sss.",
      "................sss.",
      "................ss..",
    ],
  },
  side: {
    over: [
      ...turned,
      "..bbb.bbbbbbbbbbsss.",
      ".........bbbbbbbsss.",
      "..........bbbbbbsss.",
      "..........bb.bbbsss.",
      "..........b...bbsss.",
      "..............bbsss.",
      "..............bbss..",
      "..............sss...",
    ],
  },
  backQuarter: {
    over: [
      ...turned,
      "..bbbbbbbbbbbbbbsss.",
      "...bbbbbbbbbbbbbsss.",
      "....bbbbbbbbbbbbsss.",
      "....b..bbbbbbbbbsss.",
      ".......bbbbbbbbbsss.",
      ".......bbbbbbbbbsss.",
      ".......bbbbbbbbsss..",
      "........bbbbbbbss...",
      ".........ssssss.....",
    ],
  },
  back: {
    ears: true,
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
      ".....ssssssssss.....",
    ],
  },
} as const satisfies ChibiCut;

/** Gone from the brow to the top of the head; the sides and the back still there. */
const BALDING = {
  front: {
    ears: true,
    over: [
      ".......bbbbbb.......",
      ".....bblllbbbbs.....",
      "....bbbbbbbbbsss....",
      "...bbb........sss...",
      "...bbb........sss...",
      "..bbb..........sss..",
      "..bbb..........sss..",
      "..bb............ss..",
      "..b..............s..",
    ],
  },
  frontQuarter: {
    over: [
      "........bbbbbb......",
      "......bblllbbbbs....",
      ".........llbbbbss...",
      "............bbbbss..",
      ".............bbbss..",
      "............bbbbsss.",
      "............bbbbsss.",
      "............bbbbsss.",
      "............bb.bsss.",
      ".............b..sss.",
      "................sss.",
      "................ss..",
    ],
  },
  side: {
    over: [
      "........bbbbbb......",
      ".......bllbbbbbs....",
      ".........llbbbbss...",
      "...........bbbbbss..",
      "............bbbbss..",
      "...........bbbbbsss.",
      "..........bbbbbbsss.",
      "..........bbbbbbsss.",
      "..........bb.bbbsss.",
      "..........b...bbsss.",
      "..............bbsss.",
      "..............bbss..",
      "..............sss...",
    ],
  },
  backQuarter: CROPPED.backQuarter,
  back: CROPPED.back,
} as const satisfies ChibiCut;

/** Drawn back off the brow over bare ears, to a tail. */
const SWEPT = {
  front: [
    ...straight.slice(0, 5),
    "..bbbbbbb..bbbbsss..",
    "..bbbb........bbss..",
    "..bb............ss..",
    "..b..............s..",
  ],
  frontQuarter: [
    ...turned.slice(0, 5),
    "...bbbb..bbbbbbbsss.",
    "..b.........bbbbsss.",
    ".............bbbsss.",
    "..............b.sss.",
    "................sss.",
    "................ss..",
  ],
  side: [
    ...turned.slice(0, 5),
    "....bbbbbbbbbbbbsss.",
    ".......bbbbbbbbbsss.",
    ".........bbbbbbbsss.",
    "..........bbbbbbsss.",
    "..............bbsss.",
    "..............bbsss.",
    "..............bsss..",
    "..............sss...",
  ],
} as const;

/** Swept back to the players' own tail. */
const SWEPT_TAIL = {
  front: { ...PONYTAIL.front, over: SWEPT.front },
  frontQuarter: { ...PONYTAIL.frontQuarter, over: SWEPT.frontQuarter },
  side: { ...PONYTAIL.side, over: SWEPT.side },
  backQuarter: PONYTAIL.backQuarter,
  back: PONYTAIL.back,
} as const satisfies ChibiCut;

/** Swept back to a short tail, tied high with a thong. */
const HIGH_TAIL = {
  front: {
    ears: true,
    over: SWEPT.front,
    behind: [
      ...blank(3),
      ".................kk",
      ".................kk",
      ".................bbb",
      ".................bbbs",
      "..................bbs",
      "..................bbs",
      "..................bbs",
      ".................bbbs",
      ".................bbs",
      ".................bbs",
      ".................bs",
    ],
  },
  frontQuarter: {
    over: SWEPT.frontQuarter,
    behind: [
      ...blank(3),
      "..................kk",
      "..................kk",
      "..................bbb",
      "..................bbbs",
      "...................bbs",
      "...................bbs",
      "...................bbs",
      "..................bbbs",
      ".................bbbs",
      "..................bbs",
      "..................bs",
    ],
  },
  side: {
    over: SWEPT.side,
    tail: [
      ...blank(3),
      ".................kk",
      ".................kk",
      ".................dbbb",
      ".................dbbbs",
      "..................dbbs",
      "..................dbbs",
      "..................dbbs",
      ".................dbbbs",
      ".................dbbs",
      ".................dbs",
      ".................ds",
    ],
  },
  backQuarter: {
    over: PONYTAIL.backQuarter.over,
    tail: [
      ...blank(3),
      "..............kkk",
      "..............kkk",
      ".............dbbbd",
      ".............dlbbbd",
      ".............dlbbbd",
      "..............dbbbs",
      "..............dbbs",
      "..............dbbs",
      "..............dbs",
      "...............s",
    ],
  },
  back: {
    ears: true,
    over: PONYTAIL.back.over,
    tail: [
      ...blank(3),
      "........kkkk",
      "........kkkk",
      ".......dbbbbd",
      ".......dlbbbd",
      ".......dlbbbd",
      ".......dlbbbd",
      ".......dbbbsd",
      ".......dbbbs",
      "........dbs",
      "........ds",
    ],
  },
} as const satisfies ChibiCut;

/** Swept back to a tail tied at the nape: down the back, or forward over the near shoulder seen from the front. */
const LOW_TAIL = {
  front: {
    ears: true,
    over: SWEPT.front,
    tail: [
      ...blank(13),
      "..............TT",
      ".............bbbs",
      ".............bbbs",
      ".............bbbs",
      ".............bbs",
      ".............bbs",
      ".............bs",
    ],
  },
  frontQuarter: {
    over: SWEPT.frontQuarter,
    tail: [
      ...blank(13),
      "..............TT",
      ".............bbbs",
      ".............bbbs",
      ".............bbbs",
      ".............bbs",
      ".............bbs",
      ".............bs",
    ],
  },
  side: {
    over: SWEPT.side,
    tail: [
      ...blank(12),
      "..............TT",
      "..............TT",
      ".............dbbbs",
      ".............bbbs",
      ".............bbbs",
      ".............bbbs",
      ".............bbs",
      ".............bbs",
      ".............bs",
    ],
  },
  backQuarter: {
    over: PONYTAIL.backQuarter.over,
    tail: [
      ...blank(12),
      "............TTT",
      "............TTT",
      "............bbbbs",
      "............bbbbs",
      "............bbbbs",
      "............bbbs",
      "............bbbs",
      ".............bbs",
      ".............bs",
    ],
  },
  back: {
    ears: true,
    over: PONYTAIL.back.over,
    tail: [
      ...blank(12),
      "........TTTT",
      "........TTTT",
      ".......bbbbss",
      ".......bbbbss",
      ".......bbbbss",
      ".......bbbbss",
      "........bbss",
      "........bbs",
      ".........s",
    ],
  },
} as const satisfies ChibiCut;

/**
 * Parted in the middle, close to the head and over the ears, into one braid that hangs as a low tail does: a shade
 * lighter than the head, so black hair shows on a dark coat.
 */
const plaitAt = (column: number, row: number, turns: number) => {
  const plait = Array.from({ length: turns }, () => ["blll", "bllb", ".dd."]).flat().slice(0, -1);
  return [...blank(row), ...[...plait, ".TT.", ".bs."].map((line) => ".".repeat(column) + line)];
};
const BRAID = {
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

/** Short and parted at the side: a long lock over the far temple, cut in close to the nape. */
const SIDE_PARTED = {
  front: {
    over: [
      ...straight,
      "..bbbbbbbbbbbbbsss..",
      "..bbbbbbbbbbs.bbss..",
      "..bbbbbbbb.....bss..",
      "..bbbbb.........ss..",
      "..bbb...........ss..",
      "..bbb...........ss..",
      "..bbb............s..",
      "..bb................",
      "...b................",
    ],
  },
  frontQuarter: {
    over: [
      ...turned,
      "..bbbbbbbbbbbbbbsss.",
      "..bbbbbbbb.bbbbbsss.",
      "..bbbbb.....bbbbsss.",
      "..bbb.......bbbbsss.",
      "..b.........bbbbsss.",
      "..b.........bbbbsss.",
      "..b.........bbbsss..",
      ".............bbsss..",
      "..............sss...",
    ],
  },
  side: {
    over: [
      ...turned,
      "..bbbbbbbbbbbbbbsss.",
      "..bbbbbb.bbbbbbbsss.",
      "...bb....bbbbbbbsss.",
      ".........bbbbbbbsss.",
      ".........bbbbbbbsss.",
      ".........bbbbbbbsss.",
      "..........bbbbbsss..",
      "...........bbbbsss..",
      ".............bsss...",
      "..............ss....",
    ],
  },
  backQuarter: {
    over: [
      ...turned,
      "..bbbbbbbbbbbbbbsss.",
      "..bbbbbbbbbbbbbbsss.",
      "..bbbbbbbbbbbbbbsss.",
      "..bbbbbbbbbbbbbbsss.",
      "...bbbbbbbbbbbbbsss.",
      "...bbbbsbbbbbsbbsss.",
      "...bbbbsbbbbbsbsss..",
      "....bbbsbbbbbsbsss..",
      "......bsbbbbbsss....",
      ".......ssssssss.....",
    ],
  },
  back: {
    over: [
      ...straight,
      "..bbbbbbbbbbbbbsss..",
      "..bbbbbbbbbbbbbsss..",
      "..bbbbbbbbbbbbbsss..",
      "..bbbbbbbbbbbbbsss..",
      "..bbbbbbbbbbbbbsss..",
      "..bbbbsbbbbbsbbsss..",
      "..bbbbsbbbbbsbbsss..",
      "...bbbsbbbbbsbsss...",
      "....bbsbbbbbsss.....",
      "......ssssssss......",
    ],
  },
} as const satisfies ChibiCut;

export const FOLK_CUTS = {
  cropped: hairArt(CROPPED), balding: hairArt(BALDING), sweptTail: hairArt(SWEPT_TAIL), highTail: hairArt(HIGH_TAIL),
  lowTail: hairArt(LOW_TAIL), braid: hairArt(BRAID), sideParted: hairArt(SIDE_PARTED),
} as const satisfies Record<string, Art>;
export type FolkCut = keyof typeof FOLK_CUTS;
