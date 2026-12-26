import type { Equipment, ItemId, Slot } from "@infinite-tower/shared";
import type { BattleBuild } from "../../../gfx/look/battle.js";
import { SHAPES, STARTER_WEAR, type Extra, type PersonWear } from "./body.js";
import { sectionAt } from "./loft.js";
import { M_PER_PX, restAt } from "./skeleton.js";

const FORE = -restAt("hand.R", "medium").y / M_PER_PX;

// On the crown joint a hat sits on the hair: the head's half-sizes (head.ts) × 1.1, its middle 10.5 px down.
const SACK_DEPTH = 3;
/** Where the ribs' back is from the back joint (px, +z ahead), so a backpack rests on it. */
const ribsBack = (b: BattleBuild) => 4.35 - 0.57 * b.shoulder;
const sackAt = (b: BattleBuild) => ribsBack(b) - SACK_DEPTH + 0.3;
const ribsFront = (b: BattleBuild, y: number) => {
  const s = sectionAt(SHAPES.ribs.sections(b), y);
  return s.z + (s.dz ?? 0);
};
const shoulderStrap = (dx: number): Extra => ({
  on: "ribs", ramp: "leather", sections: (b) => [0.6, 3.4, 5].map((y) => ({ y, x: 0.7, z: 0.35, dx,
    dz: ribsFront(b, y) })),
});
const backStrap = (dx: number): Extra => ({
  on: "back", ramp: "leather", sections: (b) => [-7.6, -1.4].map((y) => ({ y, x: 0.65, z: 0.45, dx,
    dz: sackAt(b) - SACK_DEPTH })),
});

/** Down the back of the modelled coat (px from the back joint, +z ahead): where a pack rests. */
const COAT_BACK = 0.9;
const strapDown = (dx: number): Extra => ({
  on: "back", ramp: "leather", sections: () => [-7.6, -1.4].map((y) => ({ y, x: 0.65, z: 0.4, dx, dz: COAT_BACK - 5.3 })),
});
/** Over a shoulder of the modelled coat, down its front and under the arm to the pack (px from the chest joint). */
const strapOver = (side: 1 | -1): Extra => ({
  on: "ribs", ramp: "leather", roundness: 3, sections: () => [
    { y: -5.9, z: 1.7, dx: 4.35, dz: -1 }, { y: -5.1, z: 1.9, dx: 4.35, dz: -0.6 }, { y: -4.6, z: 0.9, dx: 4.15, dz: 1.1 },
    { y: -4, z: 0.4, dx: 3.85, dz: 2.1 }, { y: -3, z: 0.3, dx: 3.5, dz: 2.75 }, { y: -2, z: 0.3, dx: 3.3, dz: 3.05 }, { y: 0, z: 0.3, dx: 3.2, dz: 3.45 },
    { y: 1, z: 0.3, dx: 3.2, dz: 3.45 }, { y: 2, z: 0.3, dx: 3.2, dz: 3.2 }, { y: 3, z: 0.35, dx: 3.2, dz: 2.8 },
    { y: 4, z: 0.5, dx: 3.15, dz: 2.1 }, { y: 4.8, z: 2, dx: 3.1, dz: -0.35 }, { y: 5.6, z: 1.5, dx: 3.05, dz: -0.4 },
  ].map((s) => ({ ...s, x: 0.7, dx: side * s.dx })),
});

// Rings are too small to show.
export const WORN: Partial<Record<ItemId, PersonWear>> = {
  "wool-cap": { covers: {}, extras: [
    { on: "crown", ramp: "greyfur", sections: () => [
      { y: -8.2, x: 10.95, z: 11 }, { y: -6.6, x: 10.5, z: 10.5 }, { y: -5, x: 9.5, z: 9.4 }, { y: -3, x: 7.9, z: 7.7 },
      { y: -1.2, x: 5.3, z: 5.15 }, { y: 0.1, x: 2.4, z: 2.3 }, { y: 0.6, x: 1.2, z: 1.2 },
    ] },
    { on: "crown", ramp: "fat", roundness: 2, sections: () => [
      { y: 0.3, x: 1.2, z: 1.2 }, { y: 1.5, x: 2.1, z: 2.1 }, { y: 2.8, x: 1.6, z: 1.6 }, { y: 3.3, x: 0.3, z: 0.3 },
    ] },
  ], bent: [
    { on: "crown", ramp: "greyfur", sections: () => [
      { y: -7.6, x: 11.3, z: 11.1 }, { y: -5.4, x: 11.1, z: 10.9 }, { y: -3.4, x: 9.9, z: 9.8 }, { y: -1.4, x: 8, z: 7.9 },
      { y: 0.4, x: 5.4, z: 5.3 }, { y: 1.4, x: 2.6, z: 2.5 }, { y: 1.7, x: 1.2, z: 1.2 },
    ] },
    { on: "crown", ramp: "fat", roundness: 2, sections: () => [
      { y: 1.4, x: 1.2, z: 1.2 }, { y: 2.6, x: 2.1, z: 2.1 }, { y: 3.9, x: 1.6, z: 1.6 }, { y: 4.4, x: 0.3, z: 0.3 },
    ] },
  ] },
  "feathered-hat": { covers: {}, extras: [
    // Narrow on the bow's side, so the drawn bow shows past it from the shoulder camera.
    { on: "crown", ramp: "oxblood", roundness: 2, sections: () => [
      { y: -6.6, x: 13, z: 12.8, dx: 1.2 }, { y: -5.8, x: 13, z: 12.8, dx: 1.2 },
    ] },
    { on: "crown", ramp: "oxblood", sections: () => [
      { y: -6, x: 10.7, z: 10.4 }, { y: -1.5, x: 9.6, z: 9.3 }, { y: 2, x: 8.4, z: 8 }, { y: 2.6, x: 5.5, z: 5.2 },
    ] },
    { on: "crown", ramp: "fat", roundness: 2, sections: () => [
      { y: -3, x: 0.5, z: 0.5, dx: 8.5, dz: -4 }, { y: 0, x: 1.8, z: 1.2, dx: 10, dz: -7 },
      { y: 4, x: 1.6, z: 1.1, dx: 11, dz: -10.5 }, { y: 7, x: 0.3, z: 0.3, dx: 11.5, dz: -13 },
    ] },
  ] },
  "canvas-backpack": { covers: {}, extras: [
    { on: "back", ramp: "canvas", roundness: 2.7, sections: (b) => [
      { y: -9.2, x: 4.6, z: 2.2 }, { y: -8.4, x: 5.7, z: SACK_DEPTH }, { y: -3, x: 6.1, z: SACK_DEPTH + 0.2 },
      { y: 1.5, x: 5.8, z: SACK_DEPTH }, { y: 3, x: 5.1, z: 2.5 }, { y: 3.5, x: 4, z: 1.8 },
    ].map((s) => ({ ...s, dz: sackAt(b) })) },
    { on: "back", ramp: "canvas", roundness: 2.7, sections: (b) => [
      { y: -2, x: 6.25, z: SACK_DEPTH + 0.45 }, { y: -1.3, x: 6.45, z: SACK_DEPTH + 0.55 },
      { y: 2.6, x: 5.9, z: SACK_DEPTH + 0.35 }, { y: 3.8, x: 4.6, z: SACK_DEPTH - 0.4 },
    ].map((s) => ({ ...s, dz: sackAt(b) })) },
    backStrap(-2.8), backStrap(2.8), shoulderStrap(-3.2), shoulderStrap(3.2),
  ], bent: [
    { on: "back", ramp: "canvas", roundness: 2.7, sections: () => [
      { y: -8.2, x: 3.9, z: 1.7 }, { y: -7.4, x: 4.8, z: 2.4 }, { y: -2.4, x: 5.1, z: 2.6 }, { y: 1.2, x: 4.8, z: 2.4 },
      { y: 2.4, x: 4.2, z: 2 }, { y: 2.8, x: 3.2, z: 1.4 },
    ].map((s) => ({ ...s, dz: COAT_BACK - 2.5 })) },
    { on: "back", ramp: "canvas", roundness: 2.7, sections: () => [
      { y: -1.6, x: 5.25, z: 2.8 }, { y: -1, x: 5.4, z: 2.9 }, { y: 2.1, x: 4.9, z: 2.65 }, { y: 3.1, x: 3.8, z: 2 },
    ].map((s) => ({ ...s, dz: COAT_BACK - 2.5 })) },
    strapDown(-2.4), strapDown(2.4), strapOver(-1), strapOver(1),
  ] },
  "leather-belt": { covers: {}, extras: [
    { on: "belly", ramp: "leather", band: { from: -1, to: 1.2, grow: 0.7 } },
    { on: "belly", ramp: "steel", roundness: 4, sections: (b) => [-0.9, 1.1].map((y) => ({
      y, x: 1.4, z: 0.5, dz: b.waist * 0.7 + 0.6,
    })) },
  ], bent: [
    { on: "belly", ramp: "leather", roundness: 2.3, sections: () => [
      { y: -3.3, x: 5.35, z: 4.05 }, { y: -3, x: 5.5, z: 4.2 }, { y: -2.4, x: 5.5, z: 4.2 }, { y: -1.5, x: 5.15, z: 3.9 },
      { y: -1.1, x: 4.75, z: 3.5 },
    ] },
    { on: "belly", ramp: "steel", roundness: 4, sections: () => [-3.2, -1.2].map((y) => ({ y, x: 1.35, z: 0.4, dz: 4.3 })) },
  ] },
  "braided-bracelet": { covers: {}, extras: [
    { on: "forearm", ramp: "crust", band: { from: -FORE + 1.4, to: -FORE + 3.4, grow: 0.85 } },
  ], bent: [
    { on: "forearm", ramp: "crust", sections: () => [
      { y: -FORE + 1.6, x: 1.9, z: 1.9 }, { y: -FORE + 1.9, x: 2.15, z: 2.15 }, { y: -FORE + 2.9, x: 2.1, z: 2.1 },
      { y: -FORE + 3.2, x: 1.8, z: 1.8 },
    ] },
  ] },
};

const SHOWN = [
  "legs", "boots", "body", "belt", "back", "leftWrist", "rightWrist", "head", "cap",
] as const satisfies readonly Slot[];
type ShownSlot = (typeof SHOWN)[number];
export type ShownGear = Partial<Record<ShownSlot, ItemId>>;
const COSMETIC_OVER: Partial<Record<ShownSlot, Slot>> = {
  cap: "capCosmetic", head: "headCosmetic", body: "bodyCosmetic", legs: "legsCosmetic", boots: "bootsCosmetic",
};

export function shownGear(equipment: Equipment): ShownGear {
  const shown: ShownGear = {};
  for (const slot of SHOWN) {
    const over = COSMETIC_OVER[slot], item = (over && equipment[over]) || equipment[slot];
    if (item && WORN[item]) shown[slot] = item;
  }
  return shown;
}

export function wearOf(shown: ShownGear): Record<string, PersonWear> {
  const wear: Record<string, PersonWear> = { ...STARTER_WEAR };
  for (const [slot, item] of Object.entries(shown) as [ShownSlot, ItemId][]) {
    const look = WORN[item]!, side: Extra["side"] = slot === "leftWrist" ? "L" : slot === "rightWrist" ? "R" : undefined;
    const sided = (extras?: readonly Extra[]) => extras?.map((x): Extra => ({ ...x, side }));
    wear[slot] = side ? { ...look, extras: sided(look.extras), bent: sided(look.bent) } : look;
  }
  return wear;
}
