import { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import type { Node } from "@babylonjs/core/node.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { Look, Vec3 } from "@infinite-tower/shared";
import { VIEWS } from "../../../gfx/look/art.js";
import { BATTLE_BUILDS } from "../../../gfx/look/body.js";
import { SPRITE_SIZE } from "../pose.js";

export const M_PER_PX = SPRITE_SIZE / VIEWS.battle.width;
const px = (n: number): number => n * M_PER_PX;

export const JOINTS = [
  "root", "hips", "spine", "chest", "neck", "head", "crown", "hair", "back",
  "upper_arm.R", "forearm.R", "hand.R", "grip.R", "upper_arm.L", "forearm.L", "hand.L", "grip.L",
  "thigh.R", "shin.R", "foot.R", "thigh.L", "shin.L", "foot.L",
] as const;
export type JointName = (typeof JOINTS)[number];

export interface Joint {
  name: JointName;
  parent: JointName | null;
  /** From its parent, in metres, at rest: feet at 0, +y up, +z ahead, +x the body's right. */
  at: Vec3;
  /** At rest, radians (Babylon's Euler order); none so far. */
  rest?: Vec3;
  /** Its x is the medium body's, scaled by this width of the body type's battle build. */
  widthBy?: "shoulder" | "hip";
  /** Drawn this many times its size, with everything on it. */
  scale?: number;
}

/**
 * The body's build, in sprite pixels (feet on 0): in between toy-like and athletic, about five heads tall
 * with the head a little big, long in the arm and leg. `headScale`: the head (and its hair and hat) against the
 * sprite's. The fight never reads these: it places the hands from the swing frame (frame.ts), so the build can change
 * without moving a blade.
 */
export const BUILD = {
  headScale: 0.56, hipsPx: 24, spinePx: 5.05, bellyPx: 5.05, neckPx: 2.7,
  upperArmPx: 9.3, forearmPx: 9.3, thighPx: 11, shinPx: 10.5,
} as const;
/** Where the ribs end and the neck and shoulders hang from them, from the chest joint (the ribs' own shape). */
const CHEST = { neckPx: 5.6, shoulderPx: 2.4, shoulderOutPx: 7 } as const;
const { headScale, hipsPx, spinePx, bellyPx, neckPx, upperArmPx, forearmPx, thighPx, shinPx } = BUILD;
const v = (x: number, y: number, z: number): Vec3 => ({ x: px(x), y: px(y), z: px(z) });

/** One rig for every body. Arms and legs hang straight down at rest. */
export const SKELETON: readonly Joint[] = [
  { name: "root", parent: null, at: v(0, 0, 0) },
  { name: "hips", parent: "root", at: v(0, hipsPx, 0) },
  { name: "spine", parent: "hips", at: v(0, spinePx, 0) },
  { name: "chest", parent: "spine", at: v(0, bellyPx, 0) },
  { name: "neck", parent: "chest", at: v(0, CHEST.neckPx, 0) },
  { name: "head", parent: "neck", at: v(0, neckPx, 0), scale: headScale },
  { name: "crown", parent: "head", at: v(0, 19, 0) },
  { name: "hair", parent: "head", at: v(0, 11.3, -8.6) },
  { name: "back", parent: "chest", at: v(0, 1.5, -4) },
  { name: "upper_arm.R", parent: "chest", at: v(CHEST.shoulderOutPx, CHEST.shoulderPx, 0), widthBy: "shoulder" },
  { name: "forearm.R", parent: "upper_arm.R", at: v(0, -upperArmPx, 0) },
  { name: "hand.R", parent: "forearm.R", at: v(0, -forearmPx, 0) },
  { name: "grip.R", parent: "hand.R", at: v(0, 0, 0) },
  { name: "upper_arm.L", parent: "chest", at: v(-CHEST.shoulderOutPx, CHEST.shoulderPx, 0), widthBy: "shoulder" },
  { name: "forearm.L", parent: "upper_arm.L", at: v(0, -upperArmPx, 0) },
  { name: "hand.L", parent: "forearm.L", at: v(0, -forearmPx, 0) },
  { name: "grip.L", parent: "hand.L", at: v(0, 0, 0) },
  { name: "thigh.R", parent: "hips", at: v(3.3, 0, 0), widthBy: "hip" },
  { name: "shin.R", parent: "thigh.R", at: v(0, -thighPx, 0) },
  { name: "foot.R", parent: "shin.R", at: v(0, -shinPx, 0) },
  { name: "thigh.L", parent: "hips", at: v(-3.3, 0, 0), widthBy: "hip" },
  { name: "shin.L", parent: "thigh.L", at: v(0, -thighPx, 0) },
  { name: "foot.L", parent: "shin.L", at: v(0, -shinPx, 0) },
];

/**
 * How much taller than the sprite's (5 px) each torso piece on these joints is drawn, so the pelvis and belly fill
 * the longer spine.
 */
export const STRETCH: Partial<Record<JointName, number>> = { hips: spinePx / 5, spine: bellyPx / 5 };
/** A piece's sections (any units) on `joint`, stretched as its joint is. */
export function stretched<S extends { y: number }>(joint: JointName, sections: readonly S[]): S[] {
  const k = STRETCH[joint] ?? 1;
  return sections.map((s) => ({ ...s, y: s.y * k }));
}

export const JOINT_OF = Object.fromEntries(SKELETON.map((j) => [j.name, j])) as Record<JointName, Joint>;

export function restAt(name: JointName, body: Look["body"]): Vec3 {
  const { at, widthBy } = JOINT_OF[name];
  if (!widthBy) return at;
  return { ...at, x: at.x * BATTLE_BUILDS[body][widthBy] / BATTLE_BUILDS.medium[widthBy] };
}

export function restInModel(name: JointName, body: Look["body"]): Vec3 {
  let x = 0, y = 0, z = 0;
  for (let j: Joint | null = JOINT_OF[name]; j; j = j.parent ? JOINT_OF[j.parent] : null) {
    // A scaled joint scales what hangs from it (no joint turns at rest).
    const at = restAt(j.name, body), k = j.parent ? scaleOf(j.parent) : 1;
    x += at.x * k;
    y += at.y * k;
    z += at.z * k;
  }
  return { x, y, z };
}

/** How much larger a joint's own frame is drawn, from its own scale and its parents'. */
export function scaleOf(name: JointName): number {
  let k = 1;
  for (let j: Joint | null = JOINT_OF[name]; j; j = j.parent ? JOINT_OF[j.parent] : null) k *= j.scale ?? 1;
  return k;
}

export type Joints = Record<JointName, TransformNode>;

const people = new WeakSet<Node>();
/** Whether a person's skeleton hangs from this node: what's under it is theirs, a blade or a hat too. */
export const isPerson = (node: Node): boolean => people.has(node);

export function buildSkeleton(scene: Scene, parent: TransformNode, body: Look["body"]): Joints {
  const joints = {} as Joints;
  people.add(parent);
  for (const j of SKELETON) {
    const node = new TransformNode(`person-${j.name}`, scene);
    node.parent = j.parent ? joints[j.parent] : parent;
    const at = restAt(j.name, body);
    node.position.set(at.x, at.y, at.z);
    if (j.rest) node.rotation.set(j.rest.x, j.rest.y, j.rest.z);
    if (j.scale) node.scaling.setAll(j.scale);
    joints[j.name] = node;
  }
  return joints;
}
