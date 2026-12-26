/** Townspeople's tails. */
import type { ChibiCut } from "../chibi.js";
import { CROWNS } from "../crowns.js";
import { PONYTAIL } from "../ponytail.js";
import { SHORT } from "../short.js";

const { straight, turned } = CROWNS;
const blank = (rows: number) => Array<string>(rows).fill("");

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

/** Parted in the middle, a lock down each cheek, to the players' own tail. */
export const PARTED_TAIL = {
  front: {
    ...PONYTAIL.front,
    over: [
      ...straight,
      "..bbbbbbbbbbbbbsss..",
      "..bbbbbb.bbbbbbsss..",
      "..bbbb.....bbbbbss..",
      "..bbb........bbsss..",
      "..bb...........sss..",
      "..bb............ss..",
      "..bb............ss..",
      "..b..............s..",
    ],
  },
  frontQuarter: {
    ...PONYTAIL.frontQuarter,
    over: [
      ...turned,
      "..bbbbbbbbbbbbbbsss.",
      "..bbb..bbbbbbbbbsss.",
      "..bb.....bbbbbbbsss.",
      "..b.........bbbbsss.",
      "..b..........bb..ss.",
      "..b..........bb..s..",
      ".............b...s..",
      ".............b......",
    ],
  },
  side: {
    ...PONYTAIL.side,
    over: [
      ...turned,
      "..bbbbbbbbbbbbbbsss.",
      "...bb.bbbbbbbbbbsss.",
      "........bbbbbbbbsss.",
      ".........bbbbbbbsss.",
      ".........bb..bbbsss.",
      ".........bb...bsss..",
      ".........b....bsss..",
      ".........b....sss...",
      "..............ss....",
    ],
  },
  backQuarter: PONYTAIL.backQuarter,
  back: PONYTAIL.back,
} as const satisfies ChibiCut;

/** Swept back to a short tail, tied high with a thong. */
export const HIGH_TAIL = {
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

/** A choppy fringe, and a tail tied at the nape: down the back, or forward over the near shoulder seen from the front. */
export const LOW_TAIL = {
  front: {
    ears: true,
    over: SHORT.front.over,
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
    over: SHORT.frontQuarter.over,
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
    over: SHORT.side.over,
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
