import type { ItemMaterial } from "../../../gfx/items/items.js";
import type { BattleBuild } from "../../../gfx/look/battle.js";
import type { Section } from "./loft.js";
import { M_PER_PX, restAt, restInModel, type JointName } from "./skeleton.js";

/** The look's ramps win over an item's of the same name. */
export type RampName = "skin" | "cloth" | "accent" | "wool" | "linen" | ItemMaterial;

export type BodyPart =
  | "pelvis" | "belly" | "ribs" | "neck" | "shoulder" | "upperArm" | "forearm" | "hand" | "thigh" | "shin" | "foot";
export interface Shape {
  joints: readonly JointName[];
  sections: (b: BattleBuild) => Section[];
  roundness?: number;
  /** Lofted along the joint's +z (ahead) rather than its +y. */
  ahead?: boolean;
}

const limbs = (bone: string): JointName[] => [`${bone}.R`, `${bone}.L`] as JointName[];
const boneLength = (j: JointName) => -restAt(j, "medium").y / M_PER_PX;
const UPPER = boneLength("forearm.R"), FORE = boneLength("hand.R"), THIGH = boneLength("shin.R");
const SHIN = boneLength("foot.R"), ANKLE = restInModel("foot.R", "medium").y / M_PER_PX;
const legHalf = (b: BattleBuild) => b.hip / 2 + 0.1;

/**
 * Each joint's radius, × the arm's or leg's thickness. Both pieces meeting at a joint end in a dome of it about the
 * joint, so however the child turns, the two stay joined by the same ball: no gap opens on the outside of a bend.
 */
export const JOINT_RADII = { shoulder: 0.42, elbow: 0.3, wrist: 0.24, hip: 0.95, knee: 0.6, ankle: 0.42 } as const;
const DOME = [0, 0.26, 0.5, 0.71, 0.87, 0.97, 1] as const;
/** Sections closing a piece round the joint at `y`: `way` −1 below it, +1 above, bottom to top either way. */
export function dome(y: number, r: number, way: 1 | -1): Section[] {
  const rings = DOME.map((up) => ({ y: y + way * up * r, x: r * Math.sqrt(1 - up * up), z: r * Math.sqrt(1 - up * up) }));
  rings[rings.length - 1] = { ...rings.at(-1)!, x: r * 0.12, z: r * 0.12 };
  return way === 1 ? rings : rings.reverse();
}

/** A boot heel to toe: px ahead of the ankle, half-width × the leg's, half-height; its sole flat on the ground. */
const FOOT: readonly (readonly [number, number, number])[] = [
  [-1.9, 0.18, 0.5], [-1.75, 0.5, 1.1], [-1.1, 0.72, 1.8], [0.4, 0.78, 2.05], [2.4, 0.82, 1.2], [4.1, 0.74, 0.92],
  [5.1, 0.52, 0.72], [5.6, 0.2, 0.36],
];

/** Sprite pixels from each part's joint, after the battle sprite's stand (battle.ts). */
export const SHAPES: Record<BodyPart, Shape> = {
  pelvis: { joints: ["hips"], sections: (b) => [
    { y: -1.6, x: b.hip - 1.4, z: b.hip * 0.58, dz: -0.1 }, { y: 0.6, x: b.hip, z: b.hip * 0.68, dz: -0.25 },
    { y: 2.8, x: b.hip - 0.25, z: b.hip * 0.66, dz: -0.15 }, { y: 5.4, x: b.waist, z: b.waist * 0.7 },
  ] },
  belly: { joints: ["spine"], sections: (b) => [
    { y: -0.4, x: b.waist, z: b.waist * 0.7 }, { y: 2.1, x: b.waist - 0.25, z: b.waist * 0.68, dz: 0.2 },
    { y: 5.4, x: b.waist + 0.3, z: b.waist * 0.74, dz: 0.15 },
  ] },
  ribs: { joints: ["chest"], sections: (b) => [
    { y: -0.3, x: b.waist + 0.2, z: b.waist * 0.73, dz: 0.15 },
    { y: 1.8, x: b.shoulder - 2, z: b.shoulder * 0.57, dz: 0.35 },
    { y: 3.4, x: b.shoulder - 2.1, z: b.shoulder * 0.55, dz: 0.15 },
    { y: 4.7, x: b.shoulder - 3, z: b.shoulder * 0.45, dz: -0.2 },
    { y: 5.6, x: b.neck + 1.3, z: b.neck + 0.8, dz: -0.2 },
  ] },
  neck: { joints: ["neck"], roundness: 2, sections: (b) => [
    { y: -1, x: b.neck * 1.12, z: b.neck * 1.05 }, { y: 1.2, x: b.neck * 1.02, z: b.neck }, { y: 3.5, x: b.neck * 0.98, z: b.neck * 0.98 },
  ] },
  shoulder: { joints: limbs("upper_arm"), roundness: 2, sections: (b) => [
    { y: -3.6, x: b.arm * 0.4, z: b.arm * 0.42 }, { y: -1.8, x: b.arm * 0.53, z: b.arm * 0.52 },
    { y: 0.4, x: b.arm * 0.54, z: b.arm * 0.52 }, { y: 1.7, x: b.arm * 0.4, z: b.arm * 0.4 },
    { y: 2.3, x: b.arm * 0.12, z: b.arm * 0.12 },
  ] },
  upperArm: { joints: limbs("upper_arm"), roundness: 2, sections: (b) => [
    ...dome(-UPPER, b.arm * JOINT_RADII.elbow, -1),
    { y: -UPPER + 1, x: b.arm * 0.34, z: b.arm * 0.35 },
    { y: -UPPER * 0.55, x: b.arm * 0.43, z: b.arm * 0.48, dz: 0.25 },
    { y: -1.6, x: b.arm * 0.46, z: b.arm * 0.46 },
    ...dome(0, b.arm * JOINT_RADII.shoulder, 1),
  ] },
  forearm: { joints: limbs("forearm"), roundness: 2, sections: (b) => [
    ...dome(-FORE, b.arm * JOINT_RADII.wrist, -1),
    { y: -FORE + 1.1, x: b.arm * 0.27, z: b.arm * 0.25 },
    { y: -FORE * 0.62, x: b.arm * 0.34, z: b.arm * 0.31 },
    { y: -FORE * 0.3, x: b.arm * 0.4, z: b.arm * 0.37, dz: 0.1 },
    { y: -0.9, x: b.arm * 0.34, z: b.arm * 0.33 },
    ...dome(0, b.arm * JOINT_RADII.elbow, 1),
  ] },
  /** A fist round the grip (the hand joint), the hilt along its y. */
  hand: { joints: limbs("hand"), roundness: 2.4, sections: (b) => [
    { y: -1.8, x: b.arm * 0.16, z: b.arm * 0.14 }, { y: -1.5, x: b.arm * 0.32, z: b.arm * 0.27 },
    { y: -0.6, x: b.arm * 0.42, z: b.arm * 0.32 }, { y: 0.4, x: b.arm * 0.4, z: b.arm * 0.31 },
    { y: 1, x: b.arm * 0.3, z: b.arm * 0.25 }, { y: 1.25, x: b.arm * 0.12, z: b.arm * 0.1 },
  ] },
  thigh: { joints: limbs("thigh"), roundness: 2, sections: (b) => [
    ...dome(-THIGH, legHalf(b) * JOINT_RADII.knee, -1),
    { y: -THIGH + 1.2, x: legHalf(b) * 0.68, z: legHalf(b) * 0.7 },
    { y: -THIGH * 0.45, x: legHalf(b) * 0.9, z: legHalf(b) * 0.93, dz: 0.15 },
    ...dome(0, legHalf(b) * JOINT_RADII.hip, 1),
  ] },
  shin: { joints: limbs("shin"), roundness: 2, sections: (b) => [
    ...dome(-SHIN, legHalf(b) * JOINT_RADII.ankle, -1),
    { y: -SHIN + 1.1, x: legHalf(b) * 0.47, z: legHalf(b) * 0.5 },
    { y: -SHIN * 0.62, x: legHalf(b) * 0.64, z: legHalf(b) * 0.7, dz: -0.15 },
    { y: -SHIN * 0.32, x: legHalf(b) * 0.76, z: legHalf(b) * 0.84, dz: -0.3 },
    { y: -1.2, x: legHalf(b) * 0.66, z: legHalf(b) * 0.7, dz: -0.1 },
    ...dome(0, legHalf(b) * JOINT_RADII.knee, 1),
  ] },
  /** Lofted heel to toe (`ahead`): x its half-width, z its half-height, dz how far its middle is below the ankle. */
  foot: { joints: limbs("foot"), roundness: 2.6, ahead: true, sections: (b) => FOOT.map(([y, w, h]) => ({
    y, x: legHalf(b) * w, z: h, dz: ANKLE - h,
  })) },
};

/** On a body part's joints (`side`: one of a pair only), or rigid on the crown or back joint. */
export interface Extra {
  on: BodyPart | "crown" | "back";
  ramp: RampName;
  band?: { from: number; to: number; grow: number };
  sections?: Shape["sections"];
  side?: "R" | "L";
  roundness?: number;
}
/** Later pieces lie over earlier ones. */
export interface PersonWear {
  covers: Partial<Record<BodyPart, RampName>>;
  extras?: readonly Extra[];
  /** The extras cut for the modelled body (mesh.ts), where the lofts' own sizes don't fit it. */
  bent?: readonly Extra[];
}

/** Keyed by the slot each fills, so something worn there replaces it. */
export const STARTER_WEAR: Readonly<Record<string, PersonWear>> = {
  legs: { covers: { pelvis: "wool", thigh: "wool", shin: "wool" } },
  boots: {
    covers: { shin: "leather", foot: "leather" },
    extras: [{ on: "shin", ramp: "leather", band: { from: -0.6, to: 0.5, grow: 0.45 } }],
  },
  body: {
    covers: { belly: "cloth", ribs: "cloth", shoulder: "cloth", upperArm: "cloth", forearm: "cloth" },
    extras: [
      { on: "pelvis", ramp: "cloth", sections: (b) => [
        { y: 0.9, x: b.hip + 1, z: (b.hip + 1) * 0.78 }, { y: 3.4, x: b.hip + 0.3, z: b.hip * 0.72 },
        { y: 5.6, x: b.waist + 0.4, z: (b.waist + 0.4) * 0.74 },
      ] },
      // The hem, rolled: a lip with some thickness, not a painted stripe.
      { on: "pelvis", ramp: "accent", roundness: 2, sections: (b) => [
        { y: 0.45, x: b.hip + 1.15, z: (b.hip + 1.15) * 0.78 }, { y: 0.75, x: b.hip + 1.42, z: (b.hip + 1.42) * 0.79 },
        { y: 1.15, x: b.hip + 1.4, z: (b.hip + 1.4) * 0.79 }, { y: 1.5, x: b.hip + 1.05, z: (b.hip + 1.05) * 0.78 },
      ] },
      { on: "belly", ramp: "leather", band: { from: -0.5, to: 1, grow: 0.4 } },
      { on: "ribs", ramp: "linen", band: { from: 4.9, to: 5.7, grow: 0.35 } },
      // The shirt's collar stands up round the neck, so only a little of it shows under the chin.
      { on: "neck", ramp: "linen", roundness: 2, sections: (b) => [
        { y: -1.2, x: b.neck + 0.9, z: b.neck + 0.9 }, { y: 0.6, x: b.neck + 0.6, z: b.neck + 0.6 },
        { y: 0.9, x: b.neck + 0.45, z: b.neck + 0.45 },
      ] },
      { on: "forearm", ramp: "accent", band: { from: -FORE + 0.5, to: -FORE + 1.5, grow: 0.38 } },
    ],
  },
};
