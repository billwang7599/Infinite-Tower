import type { Way } from "@infinite-tower/shared";
import type { PersonBuild } from "../person/model.js";
import type { PersonPose, PosedJoint } from "../person/pose.js";
import { cutStart, edgeLeading, wayCut } from "../weapons.js";
import type { ClipSample } from "./clip.js";

const TURNING: readonly PosedJoint[] = ["hips", "spine", "chest", "neck"];

/**
 * Puts a swing clip's moment on a person's pose: the hand from the sword shoulder, the blade, the body's joints, its
 * turn (about y) `turnShare` as far.
 */
export function poseFromClip(p: PersonPose, clip: ClipSample & { set: number }, b: PersonBuild, side: 1 | -1,
  way: Way, turnShare = 1): void {
  const { hand, blade } = clip;
  p.hand = { x: side * b.shoulderM + hand.x * b.reachM, y: b.shoulderY + hand.y * b.reachM, z: hand.z * b.reachM };
  p.blade = blade;
  p.edge = edgeLeading(blade, cutStart(wayCut(way, true)));
  // The body eases in from where it was as the arms do, over the swing's first moment.
  for (const [name, r] of Object.entries(clip.joints) as [PosedJoint, PersonPose["joints"][PosedJoint]][]) {
    const was = p.joints[name], k = clip.set, y = TURNING.includes(name) ? r.y * turnShare : r.y;
    p.joints[name] = { x: was.x + (r.x - was.x) * k, y: was.y + (y - was.y) * k, z: was.z + (r.z - was.z) * k };
  }
  if (p.swing) p.swing.set = clip.set;
}
