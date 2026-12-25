/** The haircuts a player can pick (LOOK_OPTIONS.hair), all on the one head and under the one choppy fringe. */
import type { Look } from "@infinite-tower/shared";
import { ACCENTS } from "../ramps.js";
import type { Lock } from "../hair.js";
import type { HairStyle } from "./player-hair.js";

const { crimson } = ACCENTS;

const CAP = "18.06,25.39 16.54,19.5 19.01,13.27 25.54,7.67 34.34,4.9 43.48,6.11 50.89,10.48 54.57,18.18 54.19,25.25 51.81,32.48 48.56,29.75 47.04,23.86 42.62,19.23 33.39,17.03 24.42,17.81";
const GAPS = "19.18,15.26 43.09,13.17 45.13,25.03! 41.88,22.31! 40.06,24.47! 37.72,20.66! 35.99,23.83! 32.66,20.1! 30.02,24.35! 26.77,21.62! 25.03,24.78! 20.88,23.14!";
/** A low dome, highest over the middle of the skull. */
const CROWN = "24.88,11.65 28.4,6.6 34,4.2 40,4.2 45.4,6.2 50.07,12.56 49.42,16.63 29.49,18.37";

const FAR_LOCK: Lock = { through: "24,10 17,18 18,38", wide: 6, seam: 0, shine: [0.3, 0.5] };
const NEAR_LOCK: Lock = { through: "41,9 44,20 40.6,38", wide: 7, seam: 0, shine: [0.26, 0.5] };
const FRINGE: readonly Lock[] = [
  { through: "36.59,7.71 42.27,15.25 41.32,27.37", wide: 8, seam: 0, shine: [0.4, 0.7, 4] },
  { through: "26.72,9.58 21.26,16.08 22.39,29.03", wide: 6.5, seam: 0, shine: [0.35, 0.65] },
  { through: "35.59,7.8 37.37,16.68 34.26,26.99", wide: 9, seam: 0, shine: [0.35, 0.7, 4] },
  { through: "30.61,8.24 25.33,16.73 28.63,31.5", wide: 8.5, seam: 0, shine: [0.35, 0.65, 4] },
  { through: "31.7,9.14 31.48,18.2 32.09,25.17", wide: 5, seam: 0, shine: [0.4, 0.7] },
];

const NAPE: readonly Lock[] = [
  { through: "46,26 50,33 53,41", wide: 7, tone: 1, seam: 0 },
  { through: "43,30 46,38 47,45", wide: 6, tone: 1, seam: 0 },
];

const short: HairStyle = {
  behind: NAPE, cap: CAP, gaps: GAPS, crown: CROWN,
  clumps: [
    { through: "48.33,15.72 53.01,23.34 53.06,35.38", wide: 7, seam: 0 },
    { through: "49.98,11.56 56.56,18.01 60.42,27.71", wide: 6, seam: 0, shine: [0.25, 0.55] },
    { through: "43.65,8.1 51.23,14.46 54.45,28.23", wide: 7, seam: 0, shine: [0.3, 0.55] },
    FAR_LOCK, NEAR_LOCK, ...FRINGE,
  ],
};

/** Over the ear and round the back to the jaw, its ends turned in under it. */
const bob: HairStyle = {
  hem: 38,
  behind: [{ through: "46,26 49,34 47,43", wide: 9, tone: 1, seam: 0, belly: 0.6 }],
  cap: CAP, gaps: GAPS, crown: CROWN,
  clumps: [
    { through: "44,9 51.6,18 53,30 48.4,44", wide: 11, root: 0.5, seam: 0, belly: 0.62, shine: [0.26, 0.46] },
    { through: "24,10 16.6,20 17,30 21,42", wide: 7, seam: 0, belly: 0.6, shine: [0.26, 0.42] },
    { through: "41,9 46,19 47,31 43.4,44", wide: 9.5, seam: 0, belly: 0.66, shine: [0.27, 0.45, 4] },
    ...FRINGE,
  ],
};

/** Parted over the brow, behind the far shoulder and down in front of the near one. */
const long: HairStyle = {
  hem: 38,
  behind: [
    { through: "22,16 15.6,34 16,60", wide: 9, root: 0.9, tone: 1, seam: 0, belly: 0.6 },
    { through: "50,14 57,30 60,58", wide: 11, root: 0.9, tone: 1, seam: 0, belly: 0.6 },
  ],
  falls: [
    { through: "51,14 56,30 60,48 59,67", wide: 10, strands: false, root: 0.9, seam: 0, belly: 0.7 },
    { through: "47,14 51,30 55,46 54,62", wide: 9, strands: false, root: 0.9, seam: 0, belly: 0.7 },
  ],
  cap: CAP, gaps: "19.2,15.3 43.1,13.2 45.1,25! 40,24! 36,23! 32,19.4! 30.4,19.4! 25,24! 20.9,24!", crown: CROWN,
  browShade: "20,14 48,14 48,26 40,26 36,23 33,20.6 31,20.6 28,24 24,26 20,28",
  clumps: [
    { through: "44,9 52.6,20 55.6,46", wide: 10, root: 0.5, seam: 0, belly: 0.5, shine: [0.24, 0.42] },
    { through: "24,10 17,20 16.2,34 17.4,52", wide: 6, seam: 0, belly: 0.6, shine: [0.18, 0.32] },
    { through: "41,9 46.6,20 45.6,43", wide: 7.5, seam: 0, belly: 0.5, shine: [0.26, 0.42, 4] },
    { through: "36.6,7.7 42.3,15.2 41.8,29", wide: 8, seam: 0, shine: [0.4, 0.7, 4] },
    { through: "26.7,9.6 20.6,16.1 20.4,27", wide: 6.5, seam: 0, shine: [0.35, 0.65] },
    { through: "32.6,8 35.4,15 37.4,27", wide: 8.5, seam: 0, shine: [0.4, 0.7, 4] },
    { through: "31.4,8 28,15 24.6,30", wide: 8, seam: 0, shine: [0.35, 0.65, 4] },
  ],
};

/** Drawn back off the ear to a tie high behind the head, the tail falling behind the near shoulder. */
const ponytail: HairStyle = {
  behind: [
    { through: "43,28 46,34 46,43", wide: 6, tone: 1, seam: 0 },
    { through: "54,13.4 59.6,14 62.4,24 60.6,40", wide: 9, root: 0.4, seam: 0, belly: 0.5, shine: [0.32, 0.52] },
    { through: "54,14 57,19 58,31 54.6,46", wide: 8, root: 0.5, seam: 0, belly: 0.5, shine: [0.28, 0.46, 4] },
  ],
  tie: (c) => c.stamp(53, 10, [".rr.", "rRSr", "rRRr", "rRRr", "rrRr", ".rr."], { r: crimson[1], R: crimson[3], S: crimson[4] }),
  cap: "18.12,25.41 16.54,19.46 19,13.26 25.55,7.67 34.33,4.89 43.48,6.1 50.4,10.2 53.8,16.4 53.4,23 50.4,28.6 47.6,31 46.95,23.86 42.62,19.23 33.39,17.03 24.42,17.81",
  gaps: GAPS, crown: CROWN,
  strands: ["47.8,27.6 51.4,22 53,16"],
  clumps: [
    { through: "42,8 47.6,9.6 53,14.6", wide: 6, seam: 0, shine: [0.4, 0.75] },
    FAR_LOCK, NEAR_LOCK, ...FRINGE,
  ],
};

export const PLAYER_HAIR = { short, bob, long, ponytail } as const satisfies Record<Look["hair"], HairStyle>;
