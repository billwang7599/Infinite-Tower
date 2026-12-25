/**
 * The top of the hair, shared by every cut so hats fit them all: rows 3 to 8, no wider than the skull (head.ts).
 * The shine is one short band, broken once, lower at its ends as the skull rounds; two apart would read as eyes.
 * One for the front and back, and one turned to the left, whichever way.
 */
export const CROWNS = {
  straight: [
    ".......bbbbbb.......",
    ".....bbllbbbbbs.....",
    "....bblllllbbbss....",
    "...bllhhhllbbbbss...",
    "...bhhllllhbbbbss...",
    "..bbbllllbbbbbbsss..",
  ],
  turned: [
    "........bbbbbb......",
    "......bbllbbbbbs....",
    ".....bblllllbbbss...",
    "....bllhhhllbbbbss..",
    "...bbhhllllhbbbbss..",
    "..bbbllllbbbbbbbsss.",
  ],
} as const;
