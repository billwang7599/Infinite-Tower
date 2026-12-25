/**
 * The top of the hair, shared by every cut so hats fit them all: rows 3 to 8, no wider than the skull (head.ts).
 * One for the front and back, and one turned to the left, whichever way.
 */
export const CROWNS = {
  straight: [
    ".......bbbbbb.......",
    ".....bbllbbbbbs.....",
    "....bblllllbbbss....",
    "...blllllllbbbbss...",
    "...blhhllhlbbbbss...",
    "..bbbllbbllbbbbsss..",
  ],
  turned: [
    "........bbbbbb......",
    "......bbllbbbbbs....",
    ".....bblllllbbbss...",
    "....blllllllbbbbss..",
    "...bblhhllhlbbbbss..",
    "..bbbllbbllbbbbbsss.",
  ],
} as const;
