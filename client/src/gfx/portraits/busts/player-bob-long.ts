/**
 * The player's bob and long hair. Both hug the skull down to the ear; below it the bob tucks in to the nape and the
 * long hair falls past the shoulders.
 */
import type { Lock } from "../hair.js";
import { CAP, FRINGE, GAPS, NEAR_LOCK } from "./player-crown.js";
import type { HairStyle } from "./player-hair.js";

/** The dark inside of the hair, over the ear and down to the collar. */
const OVER_EAR: Lock = { through: "44.4,20 45.6,30 46,42", wide: 8, root: 0.9, tone: 1 };

/** Chin-length all round, the ear covered. */
export const bob: HairStyle = {
  hem: 34,
  behind: [
    { through: "46,26 47.9,35 46.5,45", wide: 8, tone: 1, seam: 0, belly: 0.6 },
    { through: "22.5,18.5 21.4,31 22.9,43", wide: 4.4, tone: 1, seam: 0, belly: 0.6 },
  ],
  cap: CAP, gaps: GAPS,
  clumps: [
    OVER_EAR,
    { through: "45,12.6 49.6,19 50,31 47,44", wide: 7.4, seam: 1, belly: 0.5, strands: false, shine: [0.27, 0.42] },
    { through: "24.6,11.8 20.2,18.5 19.7,31 22,43.6", wide: 5.4, seam: 0, belly: 0.55, shine: [0.25, 0.42] },
    { through: "42,11 46.2,19 46.8,31 43.4,45", wide: 8.8, seam: 1, belly: 0.55, strands: false, shine: [0.27, 0.46, 4] },
    NEAR_LOCK, ...FRINGE,
  ],
};

/** Behind the far shoulder, and down over the near one beside the brooch. */
export const long: HairStyle = {
  hem: 34,
  behind: [
    { through: "22.5,16.8 21.8,30 23,44 19,58", wide: 9.6, root: 0.9, tone: 1, seam: 0, belly: 0.7 },
    { through: "44.6,15 46,30 47,44 54,60", wide: 11, root: 0.9, tone: 1, seam: 0, belly: 0.7 },
  ],
  cap: CAP, gaps: GAPS,
  clumps: [
    OVER_EAR,
    { through: "45,12.6 49.4,19 49.4,33 53,47 57,65", wide: 8.6, seam: 0, belly: 0.55, shine: [0.16, 0.27] },
    { through: "24.6,11.8 20.2,19 19.8,33 21.4,46 19,58", wide: 6, seam: 0, belly: 0.5, shine: [0.17, 0.29] },
    { through: "42,11 46.2,19 47,32 49,44 54.4,61", wide: 9.4, seam: 1, belly: 0.55, strands: false, shine: [0.19, 0.33, 4] },
    NEAR_LOCK, ...FRINGE,
  ],
};
