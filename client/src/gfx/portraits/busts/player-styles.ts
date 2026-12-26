/** The haircuts a player can pick (LOOK_OPTIONS.hair), all on the one head and under the one choppy fringe. */
import type { Look } from "@infinite-tower/shared";
import type { Lock } from "../hair.js";
import { bob, long } from "./player-bob-long.js";
import { CAP, FAR_LOCK, FRINGE, GAPS, NEAR_LOCK } from "./player-crown.js";
import type { HairStyle } from "./player-hair.js";

const NAPE: readonly Lock[] = [
  { through: "46,26 48.2,33 50,41", wide: 6.2, tone: 1, seam: 0 },
  { through: "43,30 45.4,38 46.8,45", wide: 6.5, tone: 1, seam: 0 },
];

const short: HairStyle = {
  behind: NAPE, cap: CAP, gaps: GAPS,
  clumps: [
    { through: "46.2,16.6 49.8,24 50.7,35.4", wide: 6.2, seam: 0 },
    { through: "47.3,13.1 51.9,18.1 56,28", wide: 5.6, seam: 0, shine: [0.25, 0.55] },
    { through: "43.1,10.2 48.1,15.5 50.5,28.2", wide: 6.2, seam: 0, shine: [0.3, 0.55] },
    FAR_LOCK, NEAR_LOCK, ...FRINGE,
  ],
};

/** Drawn back off the ear to a tie high behind the head, the tail falling behind the near shoulder. */
const ponytail: HairStyle = {
  behind: [
    { through: "43,28 45,34 45.4,43", wide: 6.5, tone: 1, seam: 0 },
  ],
  tail: { tie: [51, 10], locks: [
    { through: "52,13.4 57.6,14 60.4,24 58.6,40", wide: 9, root: 0.4, seam: 0, belly: 0.5, shine: [0.32, 0.52] },
    { through: "52,14 55,19 56,31 52.6,46", wide: 8, root: 0.5, seam: 0, belly: 0.5, shine: [0.28, 0.46, 4] },
  ] },
  cap: "20.5,25.4 19.4,19.7 21.1,14.5 25.7,9.8 34.3,7.5 43,8.5 47.5,11.9 49.8,17.1 49.8,23 48.4,28.6 47,31 45.4,24.8 42.6,19.5 33.4,17.7 24.9,18.3",
  gaps: GAPS,
  strands: ["47.1,27.6 48.6,22 49.3,16.8"],
  clumps: [
    { through: "42,10.1 45.7,11.4 49.3,15.6", wide: 5.3, seam: 0, shine: [0.4, 0.75] },
    FAR_LOCK, NEAR_LOCK, ...FRINGE,
  ],
};

export const PLAYER_HAIR = { short, bob, long, ponytail } as const satisfies Record<Look["hair"], HairStyle>;
