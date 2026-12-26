import type { ChibiCut } from "../chibi.js";
import { SWEPT_LONG } from "./swept.js";

/** The long cut's first `kept` rows, then its own ends. */
const cutShort = (rows: readonly string[], kept: number, ends: readonly string[]) => [...rows.slice(0, kept), ...ends];

/** Off a bare brow and behind the ears, to the jaw. */
export const SWEPT_BOB = {
  front: {
    over: cutShort(SWEPT_LONG.front.over, 11, ["..bb............ss..", "..bb............ss..", "..bbb..........sss..", "...bb..........ss..."]),
  },
  frontQuarter: {
    over: cutShort(SWEPT_LONG.frontQuarter.over, 13, ["............bbbbsss.", ".............bbsss..", "..............sss..."]),
  },
  side: {
    over: cutShort(SWEPT_LONG.side.over, 12, ["...........bbsbbsss.", "...........bbsbbsss.", "............bsbsss..", ".............ssss..."]),
  },
  backQuarter: {
    over: cutShort(SWEPT_LONG.backQuarter.over, 12, ["....bbsbbbbbsbbssss.", "....bbsbbbbbsbbssss.", ".....bbsbbbbsbssss..", "......ssssssssss...."]),
  },
  back: {
    over: cutShort(SWEPT_LONG.back.over, 12, ["..bbbsbbbbbsbbssss..", "..bbbsbbbbbsbbssss..", "...bbbsbbbbsbssss...", ".....ssssssssss....."]),
  },
} as const satisfies ChibiCut;
