import { Matrix, Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import { clamp, smoothstep, type Vec3 } from "@infinite-tower/shared";
import { holdingOf } from "../blade.js";
import type { HeldArms, PersonDrawing } from "./animation.js";
import type { PersonBuild } from "./model.js";
import type { PersonPose, PosedJoint } from "./pose.js";
import { followJoints, posedPoints } from "./skin.js";

/**
 * Beaten, a person goes to the knees, then drops forward and lies face down, a little askew, the head turned to one
 * side: the sword flat on the ground in an arm flung out ahead, the other arm (and its shield) out by its side.
 */
export const DEFEAT = {
  kneelTime: 0.24,
  /** The drop, from about the knees touching down; it gathers speed as a fall does. */
  fallAt: 0.18, fallTime: 0.36,
  /** By now every joint has eased to its place: the body's height is looked for no more (it takes its every point). */
  settledTime: 1,
} as const;

/** Joint turns (rad) on the knees and lying, for the right hand's sword; the left's mirrored. */
const KNEEL: Partial<Record<PosedJoint, Partial<Vec3>>> = {
  root: { x: 0.12 }, "thigh.R": { x: 0.05, z: 0.1 }, "thigh.L": { x: -0.05, z: -0.1 }, "shin.R": { x: 1.45 }, "shin.L": { x: 1.45 },
  "foot.R": { x: 0.9 }, "foot.L": { x: 0.9 }, spine: { x: 0.2 }, chest: { x: 0.15 }, neck: { x: 0.35 },
};
const LYING: Partial<Record<PosedJoint, Partial<Vec3>>> = {
  root: { x: Math.PI / 2, y: -0.55 }, hips: { z: 0.06 }, spine: { z: -0.08 }, chest: { x: -0.06, z: -0.06 },
  neck: { x: -0.3, y: -0.75 }, "thigh.R": { x: -0.13, z: 0.14 }, "thigh.L": { x: -0.13, z: -0.42 },
  "shin.R": { x: 0.1 }, "shin.L": { x: 0.18 }, "foot.R": { x: 1.1, y: 0.3 }, "foot.L": { x: 1.0, y: -0.5 },
};
/** Lying, the feet are this far (m) behind where they stood, so the body lies about where it fought. */
const SLID_BACK_M = 0.45;

/**
 * Where the hands end up, across and ahead of the root on the ground (m), at an arm's reach of 1, and which way the
 * blade lies. Heights are the hand's own thickness over the ground.
 */
const HAND = { out: 0.62, ahead: 1.72, upM: 0.055 } as const;
const OFF_HAND = { out: 0.95, ahead: 1.25, upM: 0.07 } as const;
const BLADE_WAY = { out: 0.62, ahead: 0.78 } as const;
const OFF_WAY = { out: 0.8, ahead: 0.6 } as const;

const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;

/** How far down it is: on its knees, and fallen, 0 to 1 each. */
export function defeatShares(deadTime: number): { kneel: number; fall: number } {
  const f = clamp((deadTime - DEFEAT.fallAt) / DEFEAT.fallTime, 0, 1);
  return { kneel: smoothstep(0, DEFEAT.kneelTime, deadTime), fall: f * f * (1.6 - 0.6 * f) };
}

/** The body's turns and where the root slides to; its height is found once they're drawn (`rootOverGround`). */
export function defeatBody(joints: PersonPose["joints"], deadTime: number, side: 1 | -1): number {
  const { kneel, fall } = defeatShares(deadTime);
  for (const name of Object.keys(joints) as PosedJoint[]) {
    const from = side === 1 ? name : mirrored(name);
    for (const axis of ["x", "y", "z"] as const) {
      const flip = axis === "x" ? 1 : side;
      joints[name][axis] = flip * lerp(kneel * (KNEEL[from]?.[axis] ?? 0), LYING[from]?.[axis] ?? 0, fall);
    }
  }
  return -SLID_BACK_M * fall;
}

const mirrored = (name: PosedJoint): PosedJoint =>
  (name.endsWith(".R") ? name.replace(/R$/, "L") : name.replace(/L$/, "R")) as PosedJoint;

/** What the hands do as it falls, in the holder's frame (feet at 0, +z ahead), not the root's: they lie on the ground. */
export interface Fallen {
  hand: Vector3; blade: Vector3; edge: Vector3;
  offHand: Vector3; offWay: Vector3; offEdge: Vector3;
}

/** On the knees the arms hang; the blade, let go limp, tips ahead towards the ground. */
const SLUMPED = { hand: { x: 0.3, y: 0.62, z: 0.2 }, blade: { x: 0.35, y: -0.15, z: 0.9 } } as const;

export function fallenHands(b: PersonBuild, deadTime: number, side: 1 | -1): Fallen {
  const { fall } = defeatShares(deadTime), yaw = side * LYING.root!.y!, c = Math.cos(yaw), s = Math.sin(yaw), r = b.reachM;
  // From the body's own ground frame (its length along `ahead`) into the holder's.
  const onGround = (out: number, ahead: number, y: number) => new Vector3(out * c + ahead * s, y, ahead * c - out * s);
  const place = (h: { out: number; ahead: number; upM: number }, at: 1 | -1) => {
    const p = onGround(at * h.out * r, h.ahead * r, h.upM), { x, y, z } = SLUMPED.hand;
    p.z -= SLID_BACK_M;
    return Vector3.Lerp(new Vector3(at * x, y, z), p, fall);
  };
  const way = (w: { out: number; ahead: number }, at: 1 | -1) => {
    const { x, y, z } = SLUMPED.blade;
    return Vector3.Lerp(new Vector3(at * x, y, z), onGround(at * w.out, w.ahead, 0), fall).normalize();
  };
  // Its edges level, its flat to the sky (a shield's face too).
  const level = (w: Vector3) => new Vector3(-w.z, 0, w.x).normalize();
  const off = -side as 1 | -1, blade = way(BLADE_WAY, side), offWay = way(OFF_WAY, off);
  return { hand: place(HAND, side), blade, edge: level(blade), offHand: place(OFF_HAND, off), offWay, offEdge: level(offWay) };
}

const toRoot = new Matrix(), turnBack = new Quaternion();

/** Those hands as the arms reach for them: in the root's frame, however it's turned now. */
export function fallenArms(f: Fallen, root: TransformNode, out: HeldArms): void {
  rootLocal(root).invertToRef(toRoot);
  Quaternion.InverseToRef(turnOf(root), turnBack);
  Vector3.TransformCoordinatesToRef(f.hand, toRoot, out.hand);
  Vector3.TransformCoordinatesToRef(f.offHand, toRoot, out.offHand);
  turnBack.multiplyToRef(holdingOf(f.blade, f.edge, out.holding), out.holding);
  turnBack.multiplyToRef(holdingOf(f.offWay, f.offEdge, out.offHolding), out.offHolding);
}

/** The root in its holder's frame. */
const rootLocal = (root: TransformNode): Matrix => Matrix.Compose(Vector3.One(), turnOf(root), root.position);
const turnOf = (root: TransformNode): Quaternion => root.rotationQuaternion ?? root.rotation.toQuaternion();

const at = new Vector3(), way = new Vector3();

/** Hands still easing down as the body drops are kept over the ground, and a blade's tip (`bladeToM` along it) with them. */
export function keepArmsUp(arms: HeldArms, root: TransformNode, bladeToM: number, offBladeToM: number): void {
  const local = rootLocal(root);
  local.invertToRef(toRoot);
  for (const [hand, holding, toM, upM] of [
    [arms.hand, arms.holding, bladeToM, HAND.upM], [arms.offHand, arms.offHolding, offBladeToM, OFF_HAND.upM],
  ] as const) {
    Vector3.TransformCoordinatesToRef(hand, local, at);
    Vector3.UpReadOnly.applyRotationQuaternionToRef(turnOf(root).multiply(holding), way);
    const least = Math.max(upM, TIP_UP_M - way.y * toM);
    if (at.y >= least) continue;
    at.y = least;
    Vector3.TransformCoordinatesToRef(at, toRoot, hand);
  }
}

/** The blade's middle at its tip is at least this far (m) over the ground: half its thickness. */
const TIP_UP_M = 0.02;

/** How far (m) the lowest point of these parts, as posed now, is over the holder's ground. */
export function lowestPart(meshes: readonly Mesh[], toHolder: Matrix): number {
  let least = Infinity;
  followJoints(meshes);
  for (const mesh of meshes) {
    const posed = posedPoints(mesh);
    if (posed) {
      least = Math.min(least, ...posed.map((p) => p.y));
      continue;
    }
    const at = mesh.getVerticesData("position");
    if (!at) continue;
    const m = mesh.computeWorldMatrix(true).multiply(toHolder).m;
    for (let i = 0; i < at.length; i += 3) {
      least = Math.min(least, at[i]! * m[1]! + at[i + 1]! * m[5]! + at[i + 2]! * m[9]! + m[13]!);
    }
  }
  return least;
}

/** It lies this deep (m) in the ground: cloth gives and grass closes round it, so it never looks set down on top. */
export const LIE_SINK_M = 0.015;

/** The root's height (m) that puts the lowest of these parts (all but the arms) on the ground. */
export function restOnGround(root: TransformNode, meshes: readonly Mesh[], deadTime: number): void {
  root.computeWorldMatrix(true);
  const lowest = lowestPart(meshes, root.parent!.getWorldMatrix().clone().invert());
  if (Number.isFinite(lowest)) root.position.y -= lowest + LIE_SINK_M * defeatShares(deadTime).fall;
}

/** Where the body's middle is off its holder on the ground (m): nothing till it's beaten, then as it falls forward. */
export function lyingShift(p: Pick<PersonDrawing, "model" | "deadTime"> | null, holder: TransformNode): { x: number; z: number } {
  if (!p?.model || p.deadTime === 0) return { x: 0, z: 0 };
  p.model.joints.spine.getWorldMatrix().getTranslationToRef(at);
  const from = holder.getAbsolutePosition();
  return { x: at.x - from.x, z: at.z - from.z };
}
