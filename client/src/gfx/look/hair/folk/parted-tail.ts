import type { ChibiCut } from "../chibi.js";
import { CROWNS } from "../crowns.js";
import { PONYTAIL } from "../ponytail.js";

const { straight, turned } = CROWNS;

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
