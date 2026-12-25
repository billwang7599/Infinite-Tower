/**
 * The chibi's hair styles a quarter turned from behind, to the left: the back of the head fills most of it, the near
 * temple's locks end at a sliver of cheek, over the near ear; a ponytail, pulled back, goes round the ear and
 * leaves it bare (head.ts draws it). Drawn and lit like the back (chibi-back.ts).
 */
import { ink } from "../art.js";
import { BEHIND_QUARTER_EAR } from "../head.js";
import { DEEP, both, ellipse, minus, polygon, union, type Pen } from "../pixels.js";
import { drawChibiHair, lock, type HairLight, type Style } from "./chibi.js";

const BEHIND_QUARTERWAYS: HairLight = {
  band: { outer: ellipse(16.4, 11, 7, 6), inner: ellipse(16.7, 11.6, 5.4, 4.6), belowY: 9, litBefore: 21 },
  onFace: true,
  underRows: 2,
};

/** Down to the hairline: where locks part, darker hair shows through, never the scalp. */
const SKULL = minus(both(ellipse(16.8, 11, 8.2, 7.6), (x, y) => y <= 17 && (y < 9 || x >= 13)), BEHIND_QUARTER_EAR);
const CROWN = union(
  both(ellipse(16.5, 10.6, 9, 8.4), (_x, y) => y <= 9),
  polygon([[13.4, 7], [25.4, 7], [25.6, 12], [24.8, 15], [13.6, 15], [13, 12]]),
);

export function drawChibiQuarterBehind(pen: Pen, style: Style): void {
  pen.fill(SKULL, ink("hair", DEEP));
  drawChibiHair(pen, style, BEHIND_QUARTERWAYS);
}

const tucked = ({ crown, locks, tie }: Style): Style => ({
  crown: minus(crown, BEHIND_QUARTER_EAR), locks: locks.map((l) => minus(l, BEHIND_QUARTER_EAR)), tie,
});
/** In front of the ear. */
const TEMPLE = lock([10.6, 6], [9.4, 13.8], 4.4, -0.2);
/** Over the ear, or round it once tucked. */
const OVER_EAR = lock([12.4, 7], [12.2, 18.8], 5.6);

export const CHIBI_HAIR_BEHIND_QUARTER = {
  short: {
    crown: CROWN,
    locks: [
      OVER_EAR, TEMPLE, lock([23.4, 8], [24.4, 17.6], 5, 0.4), lock([14.6, 8], [13.8, 18.4], 5, -0.2),
      lock([21, 8], [21.2, 19], 5.5, 0.2), lock([17.6, 8], [17.4, 19.6], 5.5),
    ],
  },
  bob: {
    crown: union(CROWN, polygon([[9.4, 7], [25, 7], [25.8, 14], [25.2, 19.6], [11, 19.8], [10, 15]])),
    locks: [
      lock([11.6, 8], [11, 20.8], 5, 0), lock([23.4, 8], [24.6, 20.6], 5.5, 0.3), lock([14.6, 8], [14.2, 21.4], 5),
      lock([20.8, 8], [21.2, 21.4], 5.5), lock([17.6, 8], [17.6, 21.6], 5.5),
    ],
  },
  long: {
    crown: union(CROWN, polygon([[9.6, 7], [14, 7], [14, 17], [11.8, 17], [10.8, 13]])),
    locks: [
      lock([12.4, 8], [12, 24.6], 4, 0), lock([23.4, 8], [23.6, 24], 5, 0.8),
      polygon([[12.6, 12], [25, 12], [23, 18], [22.8, 24], [21.6, 26], [14.4, 26], [13.4, 23]]),
      lock([14.4, 9], [14, 26.4], 4.4, -0.2), lock([20.8, 10], [21.4, 27], 4.6, 0.2), lock([17.6, 8], [17.8, 27.4], 4.6),
    ],
  },
  ponytail: tucked({
    crown: CROWN,
    locks: [
      OVER_EAR, TEMPLE, polygon([[13, 11], [24.8, 12], [23.6, 16], [21, 18], [14.4, 17.8]]),
      lock([22.6, 8], [23, 16.6], 4, 0.3), lock([19, 9.6], [23.4, 25], 8, 1.4),
    ],
    tie: ellipse(19.2, 9.8, 1.9, 1.5),
  }),
} as const satisfies Record<string, Style>;
