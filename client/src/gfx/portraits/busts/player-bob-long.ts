/**
 * The player's bob and long hair. Both hug the skull down to the ear; below it the bob tucks in to the nape and the
 * long hair falls straight.
 */
import type { Lock } from "../hair.js";
import { CAP, CROWN, FRINGE, GAPS, NEAR_LOCK } from "./player-crown.js";
import type { HairStyle } from "./player-hair.js";

/** The dark inside of the hair, over the ear and down to the collar. */
const OVER_EAR: Lock = { through: "45,20 45.6,30 46.4,42", wide: 9, root: 0.9, tone: 1 };

/** Chin-length all round, the ear covered. */
export const bob: HairStyle = {
  hem: 34,
  behind: [
    { through: "46,26 49.4,35 48,45", wide: 9, tone: 1, seam: 0, belly: 0.6 },
    { through: "21,18 19.5,31 22,43", wide: 5, tone: 1, seam: 0, belly: 0.6 },
  ],
  cap: CAP, gaps: GAPS, crown: CROWN,
  clumps: [
    OVER_EAR,
    { through: "47,10 53,18 53.6,31 50,45", wide: 7, seam: 0, belly: 0.55, shine: [0.27, 0.42] },
    { through: "45,9 49.6,18 50.4,32 46.6,47", wide: 8, seam: 1, belly: 0.55, strands: false, shine: [0.27, 0.47, 4] },
    { through: "24,10 17,18 16.8,30 20.6,43", wide: 6, seam: 0, belly: 0.55, shine: [0.25, 0.42] },
    { through: "47,12 51,20 51,35", wide: 4.4, seam: 0, belly: 0.5, strands: false, shine: [0.22, 0.5, 4] },
    { through: "41,9 46.2,19 46,31 41,45", wide: 7.5, seam: 1, belly: 0.55, strands: false, shine: [0.27, 0.46, 4] },
    NEAR_LOCK, ...FRINGE,
  ],
};

/** Shorter, tucked behind the ear. */
const bobB: HairStyle = {
  hem: 34,
  behind: [
    { through: "44.6,19 45.4,33 45.2,43", wide: 9, root: 0.9, tone: 1, seam: 0, belly: 0.6 },
    { through: "21,18 20,28 21.4,39", wide: 5, tone: 1, seam: 0, belly: 0.6 },
  ],
  cap: CAP, gaps: GAPS, crown: CROWN,
  clumps: [
    { through: "49,16 53.4,25 52.8,32 51.4,40", wide: 6, seam: 0, belly: 0.5 },
    { through: "46,9 53,17 53.4,28 50,38", wide: 7, seam: 0, belly: 0.5, shine: [0.29, 0.48] },
    { through: "48,18 50.4,27 50,35 47,43", wide: 6, seam: 0, belly: 0.55, strands: false },
    { through: "43,8 49.6,15 51,25 48.4,36", wide: 7, seam: 1, belly: 0.5, strands: false, shine: [0.3, 0.52, 4] },
    { through: "24,10 17,18 16.6,28 19.6,39", wide: 6, seam: 0, belly: 0.55, shine: [0.27, 0.43] },
    NEAR_LOCK, ...FRINGE,
  ],
};

/** All behind the shoulders but one lock on the neck. */
export const long: HairStyle = {
  hem: 34,
  behind: [
    { through: "21,16 20,30 23,44 21,58", wide: 9.5, root: 0.9, tone: 1, seam: 0, belly: 0.7 },
    { through: "48,14 50,30 50,44 51,60", wide: 9, root: 0.9, tone: 1, seam: 0, belly: 0.7 },
    { through: "50,16 52.6,30 53,43 54.6,58", wide: 7, root: 0.9, seam: 0, belly: 0.6 },
  ],
  cap: CAP, gaps: GAPS, crown: CROWN,
  clumps: [
    OVER_EAR,
    { through: "47,10 53,19 53,31 53.2,44", wide: 7, seam: 1, belly: 0.5, shine: [0.22, 0.36] },
    { through: "45,9 49.4,19 49.6,30 48.6,41", wide: 7.5, seam: 0, belly: 0.5, strands: false, shine: [0.25, 0.43, 4] },
    { through: "47,12 51.6,20 52,34", wide: 4.4, seam: 0, belly: 0.5, strands: false, shine: [0.2, 0.46, 4] },
    { through: "24,10 17,19 17,33 20,49", wide: 6.5, seam: 0, belly: 0.5, shine: [0.2, 0.34] },
    { through: "41,9 45.6,19 44.6,31 42.6,48", wide: 7.5, seam: 1, belly: 0.45, strands: false, shine: [0.23, 0.38, 4] },
    NEAR_LOCK, ...FRINGE,
  ],
};

/** Down in front of the near shoulder. */
const longB: HairStyle = {
  hem: 34,
  behind: [
    { through: "21,16 20,30 23,44 21,58", wide: 9.5, root: 0.9, tone: 1, seam: 0, belly: 0.7 },
    { through: "48,14 50,30 50,44 51,60", wide: 9, root: 0.9, tone: 1, seam: 0, belly: 0.7 },
    { through: "50,16 52.6,30 53,43 54.6,58", wide: 7, root: 0.9, seam: 0, belly: 0.6 },
  ],
  falls: [
    { through: "50,16 53,30 53,44 57.4,55 56,67", wide: 7.5, root: 0.9, seam: 0, belly: 0.65, strands: false },
    { through: "46,16 48.6,30 48.8,43 54,54 53,63", wide: 6, root: 0.9, seam: 0, belly: 0.55, strands: false },
  ],
  cap: CAP, gaps: GAPS, crown: CROWN,
  clumps: [
    OVER_EAR,
    { through: "47,10 53,19 53,31 53.6,46", wide: 7, seam: 1, belly: 0.5, shine: [0.22, 0.36] },
    { through: "45,9 49.4,19 49.6,30 50.4,47", wide: 7.5, seam: 0, belly: 0.5, strands: false, shine: [0.23, 0.38, 4] },
    { through: "47,12 51.6,20 52,34", wide: 4.4, seam: 0, belly: 0.5, strands: false, shine: [0.2, 0.46, 4] },
    { through: "24,10 17,19 17,33 20,49", wide: 6.5, seam: 0, belly: 0.5, shine: [0.2, 0.34] },
    { through: "41,9 45.6,19 44.6,30 43.4,44", wide: 7.5, seam: 1, belly: 0.45, strands: false, shine: [0.25, 0.41, 4] },
    NEAR_LOCK, ...FRINGE,
  ],
};

/** The other version of each, until Bill picks. */
export const ALTERNATES = { bob: bobB, long: longB };
