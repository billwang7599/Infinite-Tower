/** What the player's haircuts share: the skull's own hair and the choppy fringe. */
import type { Lock } from "../hair.js";

export const CAP = "18.06,25.39 16.54,19.5 19.01,13.27 25.54,7.67 34.34,4.9 43.48,6.11 50.89,10.48 54.57,18.18 54.19,25.25 51.81,32.48 48.56,29.75 47.04,23.86 42.62,19.23 33.39,17.03 24.42,17.81";
export const GAPS = "19.18,15.26 43.09,13.17 45.13,25.03! 41.88,22.31! 40.06,24.47! 37.72,20.66! 35.99,23.83! 32.66,20.1! 30.02,24.35! 26.77,21.62! 25.03,24.78! 20.88,23.14!";
/** A low dome, highest over the middle of the skull. */
export const CROWN = "24.88,11.65 28.4,6.6 34,4.2 40,4.2 45.4,6.2 50.07,12.56 49.42,16.63 29.49,18.37";

export const FAR_LOCK: Lock = { through: "24,10 17,18 18,38", wide: 6, seam: 0, shine: [0.3, 0.5] };
export const NEAR_LOCK: Lock = { through: "41,9 44,20 40.6,38", wide: 7, seam: 0, shine: [0.26, 0.5] };
export const FRINGE: readonly Lock[] = [
  { through: "36.59,7.71 42.27,15.25 41.32,27.37", wide: 8, seam: 0, shine: [0.4, 0.7, 4] },
  { through: "26.72,9.58 21.26,16.08 22.39,29.03", wide: 6.5, seam: 0, shine: [0.35, 0.65] },
  { through: "35.59,7.8 37.37,16.68 34.26,26.99", wide: 9, seam: 0, shine: [0.35, 0.7, 4] },
  { through: "30.61,8.24 25.33,16.73 28.63,31.5", wide: 8.5, seam: 0, shine: [0.35, 0.65, 4] },
  { through: "31.7,9.14 31.48,18.2 32.09,25.17", wide: 5, seam: 0, shine: [0.4, 0.7] },
];
