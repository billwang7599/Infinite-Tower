import type { GuardKind, Vec3 } from "@infinite-tower/shared";
import { edgeToward } from "./weapons.js";

export interface Held { blade: Vec3; edge: Vec3 }
export interface GuardPose { offHand: Vec3; off?: Held; hand?: Vec3; blade?: Vec3; edge?: Vec3 }
export interface GuardFit { y: number; z: number }

const UP: Vec3 = { x: 0, y: 1, z: 0 }, AHEAD: Vec3 = { x: 0, y: 0, z: 1 };
export const unit = ({ x, y, z }: Vec3): Vec3 => {
  const l = Math.hypot(x, y, z);
  return { x: x / l, y: y / l, z: z / l };
};
export const along = (p: Vec3, d: Vec3, m: number): Vec3 => ({ x: p.x + d.x * m, y: p.y + d.y * m, z: p.z + d.z * m });
const cross = (a: Vec3, b: Vec3): Vec3 =>
  ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
const shieldFacing = (face: Vec3): Held => ({ blade: UP, edge: unit(cross(UP, face)) });

// m for the right hand from the fit; edges out, crossed blades are a width apart.
export const BLOCK = {
  one: { hand: { x: 0.19, y: 0.075, z: 0.24 }, blade: { x: -1, y: 0.12, z: 0.2 }, supportM: 0.45, underM: 0.04 },
  // Both hands on the hilt: the blade lies toward the sword side, so the pommel hand sits on the off side.
  two: { blade: { x: 1, y: 0.1, z: 0.5 } },
  dual: { hand: { x: 0.14, y: -0.06, z: 0.26 }, blade: { x: -0.5, y: 0.8, z: 0.33 }, crossM: 0.11 },
  shield: { hand: { x: -0.08, y: 0.04, z: 0.3 } },
} as const;

const OFF_CARRY = {
  hand: { x: -0.2, y: -0.18, z: 0.15 }, blade: { x: -0.3, y: 0.5, z: 0.81 }, shieldFace: { x: -0.5, y: 0, z: 0.87 },
} as const;

const placer = (side: 1 | -1, fit: GuardFit) => ({
  at: ({ x, y, z }: Vec3): Vec3 => ({ x: side * x, y: fit.y + y, z: fit.z + z }),
  turned: ({ x, y, z }: Vec3): Vec3 => unit({ x: side * x, y, z }),
});

export function carryPose(kind: "dual" | "shield", side: 1 | -1, fit: GuardFit): { offHand: Vec3; off: Held } {
  const { at, turned } = placer(side, fit), blade = turned(OFF_CARRY.blade);
  const off = kind === "dual" ? { blade, edge: edgeToward(blade) } : shieldFacing(turned(OFF_CARRY.shieldFace));
  return { offHand: at(OFF_CARRY.hand), off };
}

/** `twoHanded` (0 to 1) is how far the other hand is on the hilt: the one-blade block turns toward the sword side. */
export function guardPose(kind: GuardKind, side: 1 | -1, fit: GuardFit, twoHanded = 0): GuardPose {
  const { at, turned } = placer(side, fit);
  if (kind === "shield") return { offHand: at(BLOCK.shield.hand), off: shieldFacing(AHEAD) };
  if (kind === "one") {
    const { hand, blade, supportM, underM } = BLOCK.one, two = BLOCK.two.blade, k = twoHanded;
    const way = turned({ x: blade.x + (two.x - blade.x) * k, y: blade.y + (two.y - blade.y) * k,
      z: blade.z + (two.z - blade.z) * k });
    const down = unit({ x: way.x * way.y, y: way.y * way.y - 1, z: way.z * way.y }), held = at(hand);
    return { hand: held, blade: way, edge: edgeToward(way), offHand: along(along(held, way, supportM), down, underM) };
  }
  const { hand, blade, crossM } = BLOCK.dual, main = turned(blade), off = turned({ ...blade, x: -blade.x });
  const apart = unit(cross(main, off)), out = apart.z < 0 ? -crossM / 2 : crossM / 2;
  return {
    hand: along(at(hand), apart, out), blade: main, edge: edgeToward(main),
    offHand: along(at({ ...hand, x: -hand.x }), apart, -out), off: { blade: off, edge: edgeToward(off) },
  };
}

