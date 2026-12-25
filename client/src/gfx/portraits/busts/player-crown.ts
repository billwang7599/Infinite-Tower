/** What the player's haircuts share: the skull's own hair and the choppy fringe. */
import type { Lock } from "../hair.js";
import type { Crown } from "./player-fit.js";

export const CAP = "18.06,25.39 16.54,19.5 19.01,13.27 25.54,7.67 34.34,4.9 43.48,6.11 50.89,10.48 54.57,18.18 54.19,25.25 51.81,32.48 48.56,29.75 45.4,24.8 42.62,19.23 33.39,17.03 24.42,17.81";
export const GAPS = "19.18,15.26 43.09,13.17 45.13,25.03! 41.88,22.31! 40.06,24.47! 37.72,20.66! 35.99,23.83! 32.66,20.1! 30.02,24.35! 26.77,21.62! 25.03,24.78! 20.88,23.14!";
/** Strands over the skull, from the crown to the fringe and the back: the dark between them, and where they catch light. */
export const PARTINGS = ["35,7.4 29,10.6 25,15.6", "39,7.4 36.4,10 35,14", "46,8.4 50,12 52,17"];
export const LIGHTS = ["31.6,8 27,10.8 23.4,14.6", "37,7.6 33.4,10.6 31.6,14", "42,7.4 44.4,10 45.6,13"];

export const FAR_LOCK: Lock = { through: "24,10 17.2,18 18.4,38", wide: 6.8, seam: 0, shine: [0.3, 0.5] };
export const NEAR_LOCK: Lock = { through: "41,9 44,20 40.6,38", wide: 7, seam: 0, shine: [0.26, 0.5] };
export const FRINGE: readonly Lock[] = [
  { through: "36.59,7.71 42.27,15.25 41.32,27.37", wide: 8, seam: 0, shine: [0.4, 0.7, 4] },
  { through: "26.72,9.58 21.26,16.08 22.39,29.03", wide: 6.5, seam: 0, shine: [0.35, 0.65] },
  { through: "35.59,7.8 37.37,16.68 34.26,26.99", wide: 9, seam: 0, shine: [0.35, 0.7, 4] },
  { through: "30.61,8.24 25.33,16.73 28.63,31.5", wide: 8.5, seam: 0, shine: [0.35, 0.65, 4] },
  { through: "31.7,9.14 31.48,18.2 32.09,25.17", wide: 5, seam: 0, shine: [0.4, 0.7] },
];

/** Two sizes, until Bill picks. */
export const CROWNS = {
  slim: {
    dome: "16.4,22! 16.6,17 19,12 24,8.2 30,6 37,5.3 43.5,6 49,8.6 53,12.6 54.9,16.8 54.7,22!",
    far: 0.8, back: 0.8, top: 0.9, wide: 0.92, tail: 0,
  },
  slimmer: {
    dome: "17.4,22! 17.6,17.6 19.7,13.2 24.2,9.7 30,7.7 36.5,7 42.6,7.6 47.8,9.8 51.4,13.4 53.1,17.4 52.8,22!",
    far: 0.7, back: 0.66, top: 0.84, wide: 0.88, tail: 2,
  },
} as const satisfies Record<string, Crown>;
