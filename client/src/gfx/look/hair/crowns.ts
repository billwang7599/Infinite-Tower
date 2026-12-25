/** The top of the hair, shared by every cut so hats fit them all: rows 3 to 8, a pixel at most past the skull. */
import type { ChibiFacing } from "../art.js";

export const CROWNS = {
  front: [
    "......bbbbbbbb......",
    "....bblllllbbbss....",
    "...blllllllbbbbss...",
    "..bblllllllbbbbsss..",
    "..blhhllhllbbbbsss..",
    "..bbllbbllbbbbbsss..",
  ],
  frontQuarter: [
    "......bbbbbbbbb.....",
    "....bblllllbbbbss...",
    "...blllllllbbbbbss..",
    "..bblllllllbbbbbsss.",
    "..blhhllhllbbbbbsss.",
    "..bbllbbllbbbbbbsss.",
  ],
  side: [
    ".......bbbbbbbb.....",
    ".....bblllllbbbss...",
    "....blllllllbbbbss..",
    "...bblllllllbbbbsss.",
    "...blhhllhllbbbbsss.",
    "..bbbllbbllbbbbbsss.",
  ],
  backQuarter: [
    "......bbbbbbbbb.....",
    "....bblllllbbbbss...",
    "...blllllllbbbbbss..",
    "..bblllllllbbbbbsss.",
    "..blhhllhllbbbbbsss.",
    "..bbllbbllbbbbbbsss.",
  ],
  back: [
    "......bbbbbbbb......",
    "....bblllllbbbss....",
    "...blllllllbbbbss...",
    "..bblllllllbbbbsss..",
    "..blhhllhllbbbbsss..",
    "..bbllbbllbbbbbsss..",
  ],
} as const satisfies Record<ChibiFacing, readonly string[]>;
