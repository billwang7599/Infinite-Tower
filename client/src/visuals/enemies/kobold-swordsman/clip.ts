import type { Way } from "@infinite-tower/shared";
import type { ClipSample } from "../../battle/clips/clip.js";
import { cutStart, edgeLeading, wayCut } from "../../battle/weapons.js";
import type { KoboldModel } from "./model.js";
import type { KoboldPose } from "./pose.js";

const turn = (clip: ClipSample, axis: "x" | "y", ...names: ("hips" | "spine" | "chest")[]): number =>
  names.reduce((sum, name) => sum + (clip.joints[name]?.[axis] ?? 0), 0);

/**
 * Plays a swing clip (made on the person's skeleton) on a kobold: the hand from its sword shoulder by its own reach,
 * the blade, its hips' and chest's turn (its chest hangs from the model, so it takes the whole spine's), its chest's
 * bend and the whole body's lean.
 */
export function koboldFromClip(p: KoboldPose, clip: ClipSample & { set: number }, m: KoboldModel, way: Way): void {
  const arm = m.swordArm, reach = arm.bones.upperM + arm.bones.foreM, at = m.chest.position;
  p.hand = {
    x: at.x + arm.shoulder.x + clip.hand.x * reach, y: at.y + arm.shoulder.y + clip.hand.y * reach,
    z: at.z + arm.shoulder.z + clip.hand.z * reach,
  };
  p.blade = clip.blade;
  p.edge = edgeLeading(clip.blade, cutStart(wayCut(way, true)));
  p.bladeExact = clip.set >= 1;
  p.hipTwist = turn(clip, "y", "hips");
  p.twist = turn(clip, "y", "hips", "spine", "chest");
  p.bend = turn(clip, "x", "spine", "chest");
  p.lean = clip.joints.root?.x ?? 0;
}
