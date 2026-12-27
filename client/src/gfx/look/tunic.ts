/**
 * What every player walks the world in: a plain linen tunic to the thighs, open at the throat, belted, a leather strap
 * from their right shoulder to their left hip, as in their conversation bust.
 * Drawings are turned to our left; one that will be flipped to the right has the strap the other way (`flipped`).
 */
import { ink, type Art, type ChibiFacing, type Draw, type Frame, type Piece } from "./art.js";
import { STARTER_CLOTHES, bareHands, chibiSleeves, columns } from "./outfit.js";
import {
  BASE, SHADOW, both, grow, rect, underside, union, shift, type Mask, type Pen,
} from "./pixels.js";

const row = (y: number): Mask => rect(0, y, 31, y);

/** The torso and a row of skirt over the hips; its lowest row is all outline. */
function cloth(pen: Pen, { torso }: Frame, shadeFrom: number): void {
  pen.fill(union(torso, shift(underside(torso, 1), 0, 1)), ink("cloth", BASE));
  pen.shade((x) => x >= shadeFrom, SHADOW);
}
const belt = (pen: Pen, { torso, waistY }: Frame, over: Mask = torso): void =>
  pen.fill(both(over, row(waistY)), ink("leather", BASE));

/** Down across the chest or the back, two pixels wide, from the shoulder on our left or our right to the belt. */
type From = "left" | "right";
function strap(pen: Pen, { torso, collarY, waistY }: Frame, from: From): void {
  for (let y = collarY; y < waistY; y++) {
    const [l, r] = columns(torso, collarY + 1, 32), down = (y - collarY) / (waistY - 1 - collarY);
    const x = Math.round(from === "left" ? l + (r - 1 - l) * down : r - 1 - (r - 1 - l) * down);
    pen.fill(both(torso, rect(x, y, x + 1, y)), ink("strap", BASE));
    pen.fill(both(torso, rect(x, y, x, y)), ink("strap", from === "left" ? SHADOW : BASE));
    if (from === "right") pen.fill(both(torso, rect(x + 1, y, x + 1, y)), ink("strap", SHADOW));
  }
}

const front = (from: From, shadeFrom: number, throat: (frame: Frame) => number): Draw => (pen, frame) => {
  const x = throat(frame), { collarY } = frame;
  cloth(pen, frame, shadeFrom);
  strap(pen, frame, from);
  pen.fill(rect(x, collarY, x + 1, collarY), ink("skin", SHADOW));
  belt(pen, frame);
};
const back = (from: From, shadeFrom: number): Draw => (pen, frame) => {
  const { neck, collarY } = frame;
  cloth(pen, frame, shadeFrom);
  pen.fill(both(grow(neck), rect(0, collarY - 1, 31, collarY)), ink("cloth", BASE));
  strap(pen, frame, from);
  belt(pen, frame);
};

/**
 * Seen from the hip it comes down to, or from the shoulder it's over. The arm hangs in front of the rest: a light
 * sleeve on a shaded chest, to tell them apart.
 */
const side = (near: "hip" | "shoulder"): Piece => ({
  torsowear: (pen, frame) => {
    const { torso, collarY, waistY } = frame, [l, r] = columns(torso, collarY + 1, 32);
    cloth(pen, frame, 0);
    if (near === "hip") for (const [x, down] of [[l + 1, 2], [l + 1, 3], [r - 1, 2], [r - 1, 3]] as const) {
      pen.dot(x, collarY + down, ink("strap", BASE));
    }
    belt(pen, frame, both(grow(torso), row(waistY)));
  },
  armwear: (pen, frame) => {
    const sleeve = chibiSleeves(frame), { collarY } = frame;
    pen.fill(sleeve, ink("cloth", BASE));
    if (near === "shoulder") pen.fill(both(sleeve, rect(0, collarY, 31, collarY + 1)), ink("strap", BASE));
    bareHands(pen, frame);
  },
});

function linen(flipped: boolean): Art {
  const quarter: From = flipped ? "right" : "left", behind: From = flipped ? "left" : "right";
  const own: Partial<Record<ChibiFacing, Piece>> = {
    front: { torsowear: front("left", 17, () => 15) },
    frontQuarter: { torsowear: front(quarter, 16, ({ middle }) => middle) },
    side: side(flipped ? "shoulder" : "hip"),
    backQuarter: { torsowear: back(behind, 18) },
    back: { torsowear: back("right", 17) },
  };
  const plain = STARTER_CLOTHES.tunic!;
  return {
    ...plain,
    chibi: Object.fromEntries(Object.entries(own).map(([view, piece]) => [view, { ...plain.chibi![view as ChibiFacing], ...piece }])),
  };
}

export const LINEN_TUNIC = linen(false), LINEN_TUNIC_FLIPPED = linen(true);
