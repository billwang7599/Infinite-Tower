/** The haircuts a player can pick (LOOK_OPTIONS.hair), all on the one head and under the one choppy fringe. */
import type { Look } from "@infinite-tower/shared";
import { ACCENTS } from "../ramps.js";
import type { Lock } from "../hair.js";
import { bob, long } from "./player-bob-long.js";
import { CAP, CROWN, FAR_LOCK, FRINGE, GAPS, NEAR_LOCK } from "./player-crown.js";
import type { HairStyle } from "./player-hair.js";

const { crimson } = ACCENTS;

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
