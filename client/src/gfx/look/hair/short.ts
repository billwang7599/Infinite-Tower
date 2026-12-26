/** Short: a fringe in pointed locks, sides to the ear, cropped round to the nape; the ear bare from the side. */
import type { ChibiCut } from "./chibi.js";
import { CROWNS } from "./crowns.js";

export const SHORT = {
  front: {
    over: [
      ...CROWNS.straight,
      "..bbbbbbbbbbbbbsss..",
      "..bbbbsbbbb.bbbsss..",
      "..bbb..bbb...bbbss..",
      "..bb....bb.....bss..",
      "..bb....b.......ss..",
      "..bb............ss..",
      "...b............s...",
    ],
  },
  frontQuarter: {
    over: [
      ...CROWNS.turned,
      "..bbbbbbbbbbbbbbsss.",
      "..bb.bbbb.bbbbbbsss.",
      "..b...bbb...bbbbsss.",
      "..b...bb.....bb.sss.",
      "......b......bb..ss.",
      ".............b...ss.",
      "................bss.",
      "................ss..",
    ],
  },
  side: {
    over: [
      ...CROWNS.turned,
      "..bbbbbbbbbbbbbbsss.",
      "..bb.bbb.bbbbbbbsss.",
      "......bb..bbbbbbsss.",
      "..........bb..bbsss.",
      "...........b..bbsss.",
      "..............bbsss.",
      "..............bsss..",
      "..............sss...",
      "..............ss....",
    ],
  },
  backQuarter: {
    over: [
      ...CROWNS.turned,
      "..bbbbbbbbbbbbbbsss.",
      "..bbbbbbbbbbbbbbsss.",
      "..bbbbbbbbbbbbbbsss.",
      "...bbbbbbbbbbbbbsss.",
      "....bbbbbbbbbbbbsss.",
      ".....bbbsbbbbsbbsss.",
      ".....bbbsbbbbsbsss..",
      "......bbsbbbbsbsss..",
      "......sbbsbbbssss...",
      ".......ssssss.ss....",
    ],
  },
  back: {
    over: [
      ...CROWNS.straight,
      "..bbbbbbbbbbbbbsss..",
      "..bbbbbbbbbbbbbsss..",
      "..bbbbbbbbbbbbbsss..",
      "..bbbbbbbbbbbbbsss..",
      "..bbbbbbbbbbbbbsss..",
      "..bbbbsbbbbbsbbsss..",
      "...bbbsbbbbbsbsss...",
      "...bbbsbbbbbsbsss...",
      "....sbbsbbbbssss....",
      ".....ss.ssss.ss.....",
    ],
  },
} as const satisfies ChibiCut;
