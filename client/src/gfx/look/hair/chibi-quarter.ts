/**
 * The chibi's hair styles a quarter turned from the front, to the left: the parting goes with the face, the far side
 * lock is a sliver at its edge, and the near side and the back of the head show behind the near ear, which the shorter
 * styles leave bare (head.ts draws it). Drawn and lit like the front (chibi.ts).
 */
import { QUARTER_EAR } from "../head.js";
import { both, ellipse, minus, polygon, union } from "../pixels.js";
import { lock, type HairLight, type Style } from "./chibi.js";

export const QUARTERWAYS: HairLight = {
  band: { outer: ellipse(16.5, 11, 7, 6), inner: ellipse(16.8, 11.6, 5.4, 4.6), belowY: 8, litBefore: 21 },
  onFace: true,
  underRows: 2,
};

const TOP = both(ellipse(16.5, 10.6, 9, 8.4), (_x, y) => y <= 7);
/** The near side of the skull, behind the ear, down to the nape. */
const NEAR_SIDE = polygon([
  [18, 2.6], [22, 4], [24.8, 7.4], [25.5, 11], [25.2, 15], [24, 17.6], [22.2, 17.6], [21.6, 12], [20.4, 8], [18, 6],
]);
const CROWN = union(TOP, NEAR_SIDE);
const tucked = ({ back, crown, locks, tie }: Style): Style => ({
  back, crown: minus(crown, QUARTER_EAR), locks: locks.map((l) => minus(l, QUARTER_EAR)), tie,
});

export const CHIBI_HAIR_QUARTER = {
  short: tucked({
    back: polygon([[16, 3], [24, 7], [25, 13], [24.4, 17.6], [18, 17.6]]),
    crown: CROWN,
    locks: [
      lock([23.4, 8], [24.8, 18.4], 5.5, 0.4), lock([20.4, 6], [19.6, 15.4], 4.6, 0.2), lock([9.6, 6], [7.6, 14.6], 4, -0.5),
      lock([17.4, 5], [17.4, 13], 5), lock([10.6, 5], [9, 12.6], 4, -0.3), lock([14, 5], [12.4, 12.8], 5),
    ],
  }),
  bob: {
    back: polygon([[12, 4], [8, 8], [6.8, 14], [7.4, 19.4], [10, 20.6], [22, 21.2], [25.4, 19], [25.6, 10], [22, 4]]),
    crown: union(CROWN, polygon([[18.6, 6], [25.4, 9], [25.8, 15], [25.4, 20.4], [18.4, 20.4], [18.2, 14]]), polygon([[9.6, 6], [20, 6], [19, 10.6], [8.4, 10.6]])),
    locks: [
      lock([23, 8], [24.6, 21.2], 5.5, 0.3), lock([20, 8], [19.4, 21.2], 4.5, 0.3), polygon([[7.4, 8], [9, 8], [9, 14.4], [10, 16], [11, 20.6], [7.4, 20.2]]),
    ],
  },
  long: {
    back: polygon([[14, 3], [8, 7], [6.8, 14], [7, 24], [8.4, 26.6], [22, 28.2], [25, 27], [25.8, 16], [25, 8], [21, 3]]),
    crown: CROWN,
    locks: [
      lock([22.8, 8], [24, 28], 6, 0.6), lock([20.2, 8], [20, 27.4], 4.4, 0.6), lock([8.4, 7], [7.4, 25], 2.8, -0.2),
      lock([13.6, 4], [8.4, 12], 4.6, -0.4), lock([14.6, 4], [20, 14.6], 6, -0.7),
    ],
  },
  ponytail: tucked({
    back: union(polygon([[16, 3], [24, 7], [24.6, 13], [23.4, 17], [18, 17]]), lock([22.6, 4.4], [28.6, 20], 8.4, 2)),
    crown: CROWN,
    locks: [
      lock([22.6, 9], [23.4, 17.6], 4.5, 0.3), lock([20.4, 6], [19.6, 14.8], 4.2, 0.2), lock([9.8, 6], [7.8, 14], 3.6, -0.5),
      lock([16.6, 4], [14, 11.8], 6, -0.6), lock([13, 4], [9.4, 12.8], 5, -0.6),
    ],
  }),
} as const satisfies Record<string, Style>;
