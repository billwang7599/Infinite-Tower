import { Matrix, Quaternion, Vector3 } from "@babylonjs/core";
import type { Vec3 } from "@infinite-tower/shared";
import { holdingOf } from "../blade.js";
import type { PersonDrawing } from "../person/animation.js";
import { clipFor } from "./clip.js";

const rootToHolder = new Matrix(), holderInverse = new Matrix(), v = new Vector3(), blade = new Vector3();
const edge = new Vector3();

/**
 * Your own swing in first person from its clip: the same moment the body plays (person/pose.ts put it in the pose,
 * in the root's frame), moved to the holder's frame the view's arms are posed in. Null with no clip.
 */
export function clipInView(p: PersonDrawing): { hand: Vec3; holding: Quaternion; set: number } | null {
  const pose = p.pose, model = p.model;
  if (!pose?.swing || !model || !pose.edge || !clipFor(pose.swing.at, p.bladeSide)) return null;
  model.holder.computeWorldMatrix(true).invertToRef(holderInverse);
  model.joints.root.computeWorldMatrix(true).multiplyToRef(holderInverse, rootToHolder);
  const hand = Vector3.TransformCoordinatesToRef(v.set(pose.hand.x, pose.hand.y, pose.hand.z), rootToHolder, v);
  Vector3.TransformNormalToRef(blade.set(pose.blade.x, pose.blade.y, pose.blade.z), rootToHolder, blade).normalize();
  Vector3.TransformNormalToRef(edge.set(pose.edge.x, pose.edge.y, pose.edge.z), rootToHolder, edge).normalize();
  return {
    hand: { x: hand.x, y: hand.y, z: hand.z }, set: pose.swing.set,
    holding: holdingOf({ x: blade.x, y: blade.y, z: blade.z }, { x: edge.x, y: edge.y, z: edge.z }, new Quaternion()),
  };
}
