import type { Way } from "@infinite-tower/shared";
import type { PersonBuild } from "../person/model.js";
import type { PersonPose, PosedJoint } from "../person/pose.js";
import { cutStart, edgeLeading, wayCut } from "../weapons.js";
import type { ClipSample } from "./clip.js";

/** Puts a swing clip's moment on a person's pose: the hand from the sword shoulder, the blade, the body's joints. */
export function poseFromClip(p: PersonPose, clip: ClipSample & { set: number }, b: PersonBuild, side: 1 | -1,
  way: Way): void {
  const { hand, blade } = clip;
  p.hand = { x: side * b.shoulderM + hand.x * b.reachM, y: b.shoulderY + hand.y * b.reachM, z: hand.z * b.reachM };
  p.blade = blade;
  p.edge = edgeLeading(blade, cutStart(wayCut(way, true)));
  for (const [name, r] of Object.entries(clip.joints) as [PosedJoint, PersonPose["joints"][PosedJoint]][]) {
    p.joints[name] = { ...r };
  }
  if (p.swing) p.swing.set = clip.set;
}
