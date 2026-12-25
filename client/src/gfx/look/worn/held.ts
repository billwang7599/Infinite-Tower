/**
 * What a hand holds, on the overworld's chibi: a blade held out at an angle, a bow, a shield or a book, drawn at the
 * hand from each way the chibi faces. Small and chunky on purpose: the chibi is 32 pixels, and a blade has to keep
 * some color inside its outline to read as one.
 */
import type { Hand, ItemId } from "@infinite-tower/shared";
import { CHIBI_FACINGS, ink, type Art, type ChibiFacing, type Draw, type Layer, type Piece } from "../art.js";
import { BASE, LIGHT, SHADOW, SHINE, ellipse, polygon, rect, type Mask, type Point } from "../pixels.js";

/**
 * The fists, as the body frame (chibi-body.ts) draws them: front and back mirror; facing side there's the near one; a
 * quarter turned, the near one's on our right from the front and on our left from behind.
 */
const FIST = {
  left: [11, 25], right: [20, 25], side: [16, 25], quarterLeft: [11, 25], quarterRight: [19, 25],
} as const satisfies Record<string, Point>;

type Held =
  | { kind: "blade"; lengthPx: number; widthPx: number; blade: string; hilt: string }
  | { kind: "bow" }
  | { kind: "shield" }
  | { kind: "book" };

const steelBlade = (lengthPx: number, widthPx = 3): Held =>
  ({ kind: "blade", lengthPx, widthPx, blade: "steel", hilt: "brass" });

/** Every item a hand can hold. */
export const HELD: Readonly<Record<string, Held>> = {
  "wooden-sword": { kind: "blade", lengthPx: 11, widthPx: 3, blade: "crust", hilt: "root" },
  sword: steelBlade(11),
  "kobold-blade": steelBlade(11),
  longsword: steelBlade(13),
  greatsword: steelBlade(15, 4),
  "kobold-greatsword": steelBlade(15, 4),
  "training-bow": { kind: "bow" },
  "wooden-shield": { kind: "shield" },
  skillbook: { kind: "book" },
} satisfies Partial<Record<ItemId, Held>>;

/**
 * Where a hand is in one picture, which way is away from the body (-1 left, 1 right), which way a blade in it points,
 * and its layer.
 */
interface Grip { fist: Point; out: -1 | 1; blade: Point; layer: Layer }
/** Held up and out, as seen from the front or the back; and pointing ahead, lower: the face is in the way above. */
const UP_AND_OUT = 0.5, AHEAD: Point = [-0.85, -0.53];

/**
 * Facing us, the right hand is on our left; from behind, on our right. Facing side (left) there's one fist: it
 * holds whatever the hands hold, a shield over the front of the body; a second blade shows past the body, behind it.
 * A quarter turned (to the left) the left hand is the near one. A blade points both out and ahead: on our left the two
 * add up, and on our right they nearly cancel, so it stands almost upright.
 */
function gripOf(facing: ChibiFacing, hand: Hand, both: boolean): Grip {
  if (facing === "side") return hand === "leftHand" && both
    ? { fist: [FIST.side[0] + 1, FIST.side[1] - 1], out: -1, blade: AHEAD, layer: "hairBack" }
    : { fist: FIST.side, out: -1, blade: AHEAD, layer: "weapon" };
  if (facing === "frontQuarter" || facing === "backQuarter") {
    const ourLeft = (facing === "frontQuarter") === (hand === "rightHand");
    if (ourLeft) return { fist: FIST.quarterLeft, out: -1, blade: AHEAD, layer: "weapon" };
    return { fist: FIST.quarterRight, out: 1, blade: [0.34, -0.94], layer: facing === "backQuarter" ? "hairBack" : "weapon" };
  }
  const ourLeft = (facing === "front") === (hand === "rightHand"), out = ourLeft ? -1 : 1;
  return { fist: ourLeft ? FIST.left : FIST.right, out, blade: [out * UP_AND_OUT, -0.87], layer: "weapon" };
}

/**
 * A blade held out and up, away from the body. The hilt is in the fist; the blade passes in front of the big head's
 * edge (it's held beside it, and the head would hide it all), unless it's the far hand's, behind the body.
 */
function blade(held: Extract<Held, { kind: "blade" }>, grip: Grip): Piece {
  const { fist: [fx, fy], blade: [ux, uy] } = grip;
  const at = (along: number, across: number): Point =>
    [fx + 0.5 + ux * along - uy * across, fy + 0.5 + uy * along + ux * across];
  const half = held.widthPx / 2, len = held.lengthPx;
  const steel = polygon([at(1.5, -half), at(len - 2, -half), at(len, 0), at(len - 2, half), at(1.5, half)]);
  const guard = polygon([at(0.6, -2.6), at(1.9, -2.6), at(1.9, 2.6), at(0.6, 2.6)]);
  const handle = polygon([at(-2.2, -1), at(0.8, -1), at(0.8, 1), at(-2.2, 1)]);
  const hilt: Draw = (pen) => {
    pen.fill(handle, ink("leather", BASE));
    pen.fill(guard, ink(held.hilt, BASE));
  };
  const edge: Draw = (pen) => {
    pen.fill(steel, ink(held.blade, BASE));
    // The edge toward the light (the top left) catches it.
    pen.shade((x, y) => steel(x, y) && !steel(x - 1, y), held.blade === "steel" ? SHINE : LIGHT);
    pen.shade((x, y) => steel(x, y) && !steel(x + 1, y), SHADOW);
  };
  if (grip.layer === "weapon") return { weapon: hilt, headwear: edge };
  const whole: Draw = (pen, frame) => {
    edge(pen, frame);
    hilt(pen, frame);
  };
  return { [grip.layer]: whole };
}

/**
 * Held out from the body and leaning away from it, strung toward the body, its belly away, the fist on the grip. Big
 * and in pale wood, drawn over the arm (the upper limb past the head's edge), so it reads apart from the dark tunic
 * and the leather of a pack or quiver; facing side it stands upright out ahead of the chest.
 */
function bow({ fist: [fx, fy], out, layer }: Grip, facing: ChibiFacing): Piece {
  const side = facing === "side", lean = side ? 0 : 0.3, [up, down] = side ? [8, 5] : [10, 5];
  // Along the bow from its grip (s, up negative y) with the belly bowed `out` away from the string.
  const [ux, uy] = [out * lean, -1], norm = Math.hypot(ux, uy);
  const gx = fx + 0.5 + out * (side ? 3.5 : 1.5), gy = fy + 0.5;
  const along = (s: number, belly: number): Point => [gx + (ux / norm) * s + out * belly, gy + (uy / norm) * s];
  const curve = (s: number) => 2.2 * (1 - ((s - (up - down) / 2) / ((up + down) / 2)) ** 2);
  const stavePts: Point[] = [];
  for (let s = -down; s <= up; s += 0.25) stavePts.push(along(s, curve(s)));
  const [tipTop, tipBottom] = [along(up, 0), along(-down, 0)];
  const near = (pts: Point[], r: number): Mask => (px, py) =>
    pts.some(([x, y]) => (px + 0.5 - x) ** 2 + (py + 0.5 - y) ** 2 <= r * r);
  const stave = near(stavePts, 1.25);
  const stringPts: Point[] = [];
  for (let t = 0.08; t <= 0.92; t += 0.05) {
    stringPts.push([tipTop[0] + (tipBottom[0] - tipTop[0]) * t, tipTop[1] + (tipBottom[1] - tipTop[1]) * t]);
  }
  const string = near(stringPts, 0.5);
  const wood: Draw = (pen) => {
    pen.fill(stave, ink("crust", LIGHT));
    pen.shade((px, py) => stave(px, py) && !stave(px - 1, py), SHINE);
    pen.shade((px, py) => stave(px, py) && !stave(px + 1, py), BASE);
  };
  const cord: Draw = (pen) => pen.fill(string, ink("linen", SHINE));
  // The far hand's bow, behind the body facing side, stays whole behind it.
  if (layer !== "weapon") {
    const whole: Draw = (pen, frame) => {
      cord(pen, frame);
      wood(pen, frame);
    };
    return { [layer]: whole };
  }
  // Facing side, the head stays in front of the upper limb.
  return { weapon: cord, [side ? "armwear" : "headwear"]: wood };
}

/** How wide a round shield looks, and whether its face (with the boss) is to us or its back (boards). */
function shieldSeen(facing: ChibiFacing, out: -1 | 1): { halfWidth: number; face: boolean } {
  if (facing === "side") return { halfWidth: 2.6, face: false };
  if (facing === "front" || facing === "back") return { halfWidth: 3.6, face: facing === "front" };
  const near = (facing === "frontQuarter") === (out === 1);
  return { halfWidth: near ? 3.3 : 2.6, face: near };
}

/** A round wooden shield on the forearm. */
function shield({ fist: [fx, fy], out }: Grip, facing: ChibiFacing): Draw {
  const { halfWidth, face: faceOn } = shieldSeen(facing, out);
  const cx = facing === "side" ? fx - 2.5 : fx + 0.5 + out * 0.5, cy = fy - 0.5;
  const face = ellipse(cx, cy, halfWidth, 4), inner = ellipse(cx, cy, halfWidth - 1, 3);
  return (pen) => {
    pen.fill(face, ink("steel", SHADOW));
    pen.fill(inner, ink("root", BASE));
    pen.shade((x, y) => inner(x, y) && !inner(x - 1, y - 1), LIGHT);
    if (faceOn) pen.fill(rect(Math.floor(cx), Math.floor(cy), Math.floor(cx), Math.floor(cy)),
      ink("steel", LIGHT));
  };
}

/** Held shut at the side, its pages' edge outward. */
function book({ fist: [fx, fy], out }: Grip): Draw {
  const x0 = out < 0 ? fx - 3 : fx, cover = rect(x0, fy - 2, x0 + 3, fy + 2);
  const pages = rect(out < 0 ? x0 : x0 + 3, fy - 1, out < 0 ? x0 : x0 + 3, fy + 1);
  return (pen) => {
    pen.fill(cover, ink("oxblood", BASE));
    pen.shade(rect(x0, fy - 2, x0 + 3, fy - 2), LIGHT);
    pen.fill(pages, ink("parchment", LIGHT));
  };
}

function heldPiece(held: Held, grip: Grip, facing: ChibiFacing): Piece {
  switch (held.kind) {
    case "blade": return blade(held, grip);
    case "bow": return bow(grip, facing);
    // Over the arm it's strapped to, but for one seen from its back: that arm's over it.
    case "shield": {
      const over = facing === "side" || shieldSeen(facing, grip.out).face;
      return { [over ? "armwear" : grip.layer]: shield(grip, facing) };
    }
    case "book": return { [grip.layer]: book(grip) };
  }
}

/**
 * `item` in `hand`, drawn each way the chibi faces; null for something no hand holds. `other`: what the other hand
 * holds, if anything.
 */
export function heldArt(item: ItemId, hand: Hand, other?: ItemId): Art | null {
  const held = HELD[item];
  if (!held) return null;
  const otherHeld = other ? HELD[other] : undefined;
  const both = !!otherHeld && held.kind !== "shield" && otherHeld.kind !== "shield";
  const pieces = CHIBI_FACINGS.map((facing) => [facing, heldPiece(held, gripOf(facing, hand, both), facing)]);
  return { chibi: Object.fromEntries(pieces) as Record<ChibiFacing, Piece> };
}
