import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import { clamp } from "@infinite-tower/shared";
import type { Joints } from "./skeleton.js";

/** How fast (rad/s) an elbow may swing about the line from its shoulder to its hand. */
const SWIVEL_RATE = 14;
/** An arm nearly straight, or an elbow's old way nearly along it, has no way to keep to. */
const LEAST = 0.02;

/** Which way each elbow pointed last, in the frame the body stands in; none before it's first drawn. */
export type ElbowWays = Record<"R" | "L", Vector3 | null>;
export const newElbows = (): ElbowWays => ({ R: null, L: null });

/** Of where an elbow is sought from, the share that's the way it points already: it goes round the body, not through. */
const KEEP = 0.7;
const kept = new Vector3();

/** `pole` (in the world) turned toward the way that elbow points already. */
export function keepWay(ways: ElbowWays, joints: Joints, s: "R" | "L", pole: Vector3): Vector3 {
  const was = ways[s];
  if (!was) return pole;
  Vector3.TransformNormalToRef(was, (joints.root.parent as TransformNode).getWorldMatrix(), kept);
  return pole.normalize().scaleInPlace(1 - KEEP).addInPlace(kept.scaleInPlace(KEEP));
}

const axis = new Vector3(), foot = new Vector3(), way = new Vector3(), last = new Vector3(), across = new Vector3();

/**
 * Where the elbow is drawn: toward `elbow`, no faster than a real one swings round, so finding a clearer way past the
 * body it never jumps there. The shoulder and hand stay where they are.
 */
export function steadyElbow(
  ways: ElbowWays, joints: Joints, s: "R" | "L", shoulder: Vector3, elbow: Vector3, hand: Vector3, dt: number,
): Vector3 {
  hand.subtractToRef(shoulder, axis).normalize();
  elbow.subtractToRef(shoulder, way);
  axis.scaleToRef(Vector3.Dot(way, axis), foot).addInPlace(shoulder);
  elbow.subtractToRef(foot, way);
  const out = way.length(), stands = joints.root.parent as TransformNode, was = ways[s];
  if (out < LEAST) return elbow;
  way.scaleInPlace(1 / out);
  if (was) {
    Vector3.TransformNormalToRef(was, stands.getWorldMatrix(), last);
    last.subtractInPlace(axis.scaleToRef(Vector3.Dot(last, axis), across));
    if (last.length() > LEAST) {
      last.normalize();
      Vector3.CrossToRef(axis, last, across);
      const turn = Math.atan2(Vector3.Dot(way, across), Vector3.Dot(way, last)), most = SWIVEL_RATE * dt;
      if (Math.abs(turn) > most) {
        const by = clamp(turn, -most, most);
        last.scaleToRef(Math.cos(by), way).addInPlace(across.scaleInPlace(Math.sin(by)));
        way.scaleToRef(out, elbow).addInPlace(foot);
      }
    }
  }
  ways[s] = Vector3.TransformNormal(way, stands.getWorldMatrix().clone().invert());
  return elbow;
}
