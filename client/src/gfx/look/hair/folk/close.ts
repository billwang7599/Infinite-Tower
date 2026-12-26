/** Townspeople's hair kept close to the head: cropped, and balding. */
import type { ChibiCut } from "../chibi.js";
import { CROWNS } from "../crowns.js";

const { straight, turned } = CROWNS;

/** Clipped close, no fringe: a straight hairline high on the brow, the ears and the nape bare. */
export const CROPPED = {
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
export const BALDING = {
  front: {
    ears: true,
    over: [
      "", "", "",
      "...b............s...",
      "...bb..........ss...",
      "..bbb..........sss..",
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
