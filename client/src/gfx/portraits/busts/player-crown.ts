/** What the player's haircuts share: the hair lying on the skull, and the choppy fringe. */
import type { Lock } from "../hair.js";

export const CAP = "20.4,25.4 19.4,19.7 21.1,14.5 25.7,9.8 34.3,7.5 43,8.5 47.9,12.2 50.3,18.6 50.3,25.3 49.1,32.5 47.5,29.8 45.4,24.8 42.6,19.5 33.4,17.7 24.9,18.3";
export const GAPS = "21.2,16.2 42.7,14.4 45.1,25! 41.9,22.3! 40.1,24.5! 37.7,20.7! 36,23.8! 32.7,20.2! 30,24.4! 26.8,21.6! 25.3,24.8! 22.4,23.1!";

export const FAR_LOCK: Lock = { through: "24.6,11.8 19.8,18.5 20.7,38", wide: 6, seam: 0, shine: [0.3, 0.5] };
export const NEAR_LOCK: Lock = { through: "41,10.9 43.8,20.2 40.6,38", wide: 7, seam: 0, shine: [0.26, 0.5] };
export const FRINGE: readonly Lock[] = [
  { through: "36.6,9.8 42.2,16.2 41.3,27.4", wide: 8, seam: 0, shine: [0.4, 0.7, 4] },
  { through: "26.7,11.4 22.7,16.9 23.5,29", wide: 5.7, seam: 0, shine: [0.35, 0.65] },
  { through: "35.6,9.9 37.4,17.4 34.3,27", wide: 9, seam: 0, shine: [0.35, 0.7, 4] },
  { through: "30.6,10.3 25.5,17.4 28.6,31.5", wide: 8.5, seam: 0, shine: [0.35, 0.65, 4] },
  { through: "31.7,11 31.5,18.6 32.1,25.2", wide: 5, seam: 0, shine: [0.4, 0.7] },
];
