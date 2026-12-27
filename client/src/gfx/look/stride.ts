/**
 * The overworld chibi mid-step: the drawing they stand as, with its legs a few pixels apart. Only the body's legs move,
 * and trousers and boots are drawn against those, so any clothes over them (a robe, an apron) hang as they always do.
 */
import { render, type ChibiFacing, type Draw, type Layer, type Picture, type Piece } from "./art.js";
import { toTheAnkles } from "./costume/index.js";
import { chibiSketch, type DrawnLook } from "./look.js";
import type { Wear } from "./outfit.js";
import { SHADOW, both, type Mask } from "./pixels.js";

/** Which of their feet is ahead. */
export const FEET = ["left", "right"] as const;
export type Foot = (typeof FEET)[number];
export const OTHER_FOOT: Readonly<Record<Foot, Foot>> = { left: "right", right: "left" };

/** The legs' top row, at the hips, which stays put. */
const HIP_Y = 26;
/** The column the right one of the two legs starts at, as we look at them. */
const RIGHT_LEG_X = 16;

/** Under a robe to the ankles, only the toes come out ahead of it: no leg over the cloth it should be under. */
const toes: Mask = (_x, y) => y >= 29;

interface Leg { dx: number; up: number }
const DOWN: Leg = { dx: 0, up: 0 }, LIFTED: Leg = { dx: 0, up: 1 };

/** Seen from the front, from behind and from the quarters: the leg on our left, then the one on our right. */
const PAIRS: Readonly<Record<Exclude<ChibiFacing, "side">, Readonly<Record<Foot, readonly [Leg, Leg]>>>> = {
  front: { left: [LIFTED, DOWN], right: [DOWN, LIFTED] },
  // Turned to our left. The leg further that way going ahead parts them; the other one comes across in front of it.
  frontQuarter: { left: [LIFTED, DOWN], right: [{ dx: -1, up: 0 }, { dx: 1, up: 1 }] },
  backQuarter: { left: [{ dx: -1, up: 1 }, { dx: 1, up: 0 }], right: [DOWN, LIFTED] },
  back: { left: [LIFTED, DOWN], right: [DOWN, LIFTED] },
};

const moved = (legs: Mask, [ours, other]: readonly [Leg, Leg]): Mask => (x, y) => {
  const at = ({ dx, up }: Leg, fromX: number) => legs(fromX, y + up) && (dx === 0 || y > HIP_Y);
  const left = x - ours.dx, right = x - other.dx;
  return (left < RIGHT_LEG_X && at(ours, left)) || (right >= RIGHT_LEG_X && at(other, right))
    || (y === HIP_Y && legs(x, y));
};

/** From the side: a leg going ahead and one left behind, each slanting from its front column at the hips. */
const LEG_WIDTH = 3, SLANT = 2;
interface SideLeg { hipX: number; way: 1 | -1; up: number }
const AHEAD: SideLeg = { hipX: 13, way: -1, up: 0 }, BEHIND: SideLeg = { hipX: 15, way: 1, up: 1 };
const sideLeg = (legs: Mask, { hipX, way, up }: SideLeg): Mask => (x, y) => {
  const from = hipX + way * Math.min(SLANT, Math.max(0, y - HIP_Y));
  return x >= from && x < from + LEG_WIDTH && legs(hipX, y + up);
};

/** Each drawn on its own, the far one first and in shadow. Turned to our left, the near one is their left. */
function sideSteps(foot: Foot, legs: Mask, shown: Mask): (draw: Draw) => Draw {
  const near = sideLeg(legs, foot === "left" ? AHEAD : BEHIND), far = sideLeg(legs, foot === "left" ? BEHIND : AHEAD);
  return (draw) => (pen, frame) => {
    draw(pen, { ...frame, legs: both(far, shown) });
    pen.shade(() => true, SHADOW);
    draw(pen, { ...frame, legs: both(near, shown) });
  };
}

const LEG_LAYERS: readonly Layer[] = ["legwear", "footwear"];
const redrawn = (piece: Piece | undefined, by: (draw: Draw) => Draw): Piece | undefined =>
  piece && { ...piece, ...Object.fromEntries(LEG_LAYERS.flatMap((l) => (piece[l] ? [[l, by(piece[l])]] : []))) };

/** Facing `facing`, turned to our left as every chibi is drawn, with `foot` ahead. */
export function drawStep(look: DrawnLook, facing: ChibiFacing, foot: Foot, wear?: Wear, flipped?: boolean): Picture {
  const sketch = chibiSketch(look, facing, wear, flipped), { frame, parts } = sketch;
  if (facing === "side") {
    const steps = sideSteps(foot, frame.legs, toTheAnkles(look.costume) ? toes : () => true), hips: Mask = (x, y) => y === HIP_Y && frame.legs(x, y);
    return render({ ...sketch, frame: { ...frame, legs: hips }, parts: parts.map(([part, piece]) => [part, redrawn(piece, steps)]) });
  }
  return render({ ...sketch, frame: { ...frame, legs: moved(frame.legs, PAIRS[facing][foot]) } });
}
