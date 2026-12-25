/**
 * The chibi's body, 32x32, as a `Frame` for each way it faces. Facing front it's symmetric around x = 16, and facing
 * back it has the same outline; facing side (to the left) the chest is to the left, the near arm hangs over the torso,
 * and the feet point left. The quarter views are turned to the left too: the near arm is on our right from the front
 * and on our left from behind, the far one mostly hidden by the chest.
 */
import type { ChibiFacing, Frame } from "./art.js";
import { ellipse, mirror, polygon, rect, symmetric, union, type Point } from "./pixels.js";

const C = 32;

/** A chibi body: half-widths from the middle (x = 16) and the arms' thickness. */
export interface ChibiBuild {
  shoulders: number;
  waist: number;
  arm: number;
}

function chibiFrame(b: ChibiBuild): Frame {
  const x = (half: number) => 16 - half;
  const arm: Point[] = [
    [x(b.shoulders - b.arm + 0.4), 19.8], [x(b.shoulders - 0.6), 20.2], [x(b.shoulders), 21.2], [x(b.shoulders), 25.6],
    [x(b.shoulders - b.arm), 25.6], [x(b.shoulders - b.arm), 21.6],
  ];
  return {
    neck: rect(14, 18, 17, 20),
    torso: symmetric([[16, 19.6], [x(b.shoulders - b.arm), 19.7], [x(b.waist), 23], [x(b.waist), 26], [16, 26]], C),
    arms: mirror(polygon(arm), C),
    legs: mirror(rect(13, 26, 15, 29), C), // together, the left one x 13-15 and the right x 16-18
    middle: 16, collarY: 20, chestY: 22, armpitY: 21, waistY: 24,
    shoulders: [[x(b.shoulders - b.arm / 2), 20.5], [C - x(b.shoulders - b.arm / 2), 20.5]],
  };
}

/** The chibi facing side (left): the medium build, and the others deeper or shallower through the chest. */
function chibiSideFrame(b: ChibiBuild): Frame {
  const d = (b.shoulders - 5.6) / 2, a = (b.arm - 2.4) / 2;
  const arm = polygon([
    [14.4 - a, 19.9], [17.6 + a, 19.9], [18.1 + a, 21.4], [17.8 + a, 24.4], [14.8 - a, 24.4], [14.2 - a, 21.4],
  ]);
  return {
    neck: rect(14, 18, 16, 20),
    torso: polygon([
      [12.8 - d, 19.8], [18.8 + d, 19.6], [19.6 + d, 21.4], [19.2 + d, 26], [12.8 - d / 2, 26], [12.2 - d, 22.4],
    ]),
    arms: union(arm, ellipse(16.2, 25, 1.6 + a / 2, 1.4)),
    legs: rect(13, 26, 17, 29),
    middle: 15, collarY: 20, chestY: 22, armpitY: 21, waistY: 24,
    shoulders: [[16, 20.5], [16, 20.5]],
  };
}

/**
 * Turned between the front (or the back) and the side: narrower than either the front or the back, deeper than the
 * side. `from` 1 is from the front, -1 from behind, where the near arm is on the other side of the chest.
 */
function chibiQuarterFrame(b: ChibiBuild, from: 1 | -1): Frame {
  const d = (b.shoulders - 5.6) * 0.8, a = b.arm - 2.4, middle = 15.8;
  const at = (points: readonly Point[]): Point[] => points.map(([out, y]) => [middle + out * from, y]);
  const near = polygon(at([
    [2 - a / 2, 19.8], [4.1 + d, 20.1], [4.9 + d, 21.4], [4.9 + d, 25.6], [2.2 + d - a, 25.6], [2 + d - a, 21.6],
  ]));
  const far = polygon(at([[-2.8, 19.9], [-4.1 - d, 20.2], [-4.8 - d, 21.4], [-4.8 - d, 25.6], [-2.8 - d, 25.6], [-2.8, 21.6]]));
  const nearX = middle + (3.6 + d) * from, farX = middle - (3.8 + d) * from;
  return {
    neck: rect(14, 18, 17, 20),
    torso: polygon(at([[-3, 19.7], [2.8, 19.7], [3.2 + d, 21.4], [3 + d / 2, 26], [-3 - d / 2, 26], [-3.4 - d / 2, 21.6]])),
    arms: union(near, far),
    legs: rect(13, 26, 17, 29),
    middle: from === 1 ? 13 : 17, collarY: 20, chestY: 22, armpitY: 21, waistY: 24,
    shoulders: from === 1 ? [[farX, 20.7], [nearX, 20.5]] : [[nearX, 20.5], [farX, 20.7]],
  };
}

/** Front and back share an outline. */
export const chibiFrames = (b: ChibiBuild): Record<ChibiFacing, Frame> => ({
  front: chibiFrame(b),
  frontQuarter: chibiQuarterFrame(b, 1),
  side: chibiSideFrame(b),
  backQuarter: chibiQuarterFrame(b, -1),
  back: chibiFrame(b),
});
