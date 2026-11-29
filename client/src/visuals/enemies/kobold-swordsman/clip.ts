import type { Way } from "@infinite-tower/shared";
import type { ClipSample } from "../../battle/clips/clip.js";
import { along } from "../../battle/guard.js";
import { GRIPPED_TURN_SHARE, OFF_GRIP_M, TWO_HANDED } from "../../battle/person/pose.js";
import { cutStart, edgeLeading, wayCut } from "../../battle/weapons.js";
import type { KoboldModel } from "./model.js";
import type { KoboldPose } from "./pose.js";

const turn = (clip: ClipSample, axis: "x" | "y", ...names: ("hips" | "spine" | "chest")[]): number =>
  names.reduce((sum, name) => sum + (clip.joints[name]?.[axis] ?? 0), 0);

/**
 * Plays a swing clip (made on the person's skeleton) on a kobold: the hand from its sword shoulder by its own reach,
 * the blade, its hips' and chest's turn (its chest hangs from the model, so it takes the whole spine's), its chest's
 * bend and the whole body's lean. With the other hand on the grip (`onGrip`) and only a one-handed clip, as a
 * person's: the body turns less and the hilt stays before the chest, where both hands reach.
 */
export function koboldFromClip(
  p: KoboldPose, clip: ClipSample & { set: number; ownGrip?: boolean }, m: KoboldModel, way: Way, onGrip = 0,
): void {
  const arm = m.swordArm, reach = arm.bones.upperM + arm.bones.foreM, at = m.chest.position;
  // A two-handed clip (`ownGrip`) already turns the body and places the hilt for both hands.
  const pinned = clip.ownGrip ? 0 : onGrip, turnShare = 1 - (1 - GRIPPED_TURN_SHARE) * pinned;
  p.blade = clip.blade;
  p.edge = edgeLeading(clip.blade, cutStart(wayCut(way, true)));
  p.bladeExact = clip.set >= 1;
  p.hipTwist = turn(clip, "y", "hips") * turnShare;
  p.twist = turn(clip, "y", "hips", "spine", "chest") * turnShare;
  const free = {
    x: at.x + arm.shoulder.x + clip.hand.x * reach, y: at.y + arm.shoulder.y + clip.hand.y * reach,
    z: at.z + arm.shoulder.z + clip.hand.z * reach,
  };
  const { mid } = TWO_HANDED, c = Math.cos(p.twist), s = Math.sin(p.twist), x = mid.x * reach, z = mid.z * reach;
  const two = along({ x: at.x + x * c + z * s, y: at.y + arm.shoulder.y - mid.y * reach, z: at.z + z * c - x * s },
    clip.blade, OFF_GRIP_M / 2);
  p.hand = { x: free.x + (two.x - free.x) * pinned, y: free.y + (two.y - free.y) * pinned,
    z: free.z + (two.z - free.z) * pinned };
  p.bend = turn(clip, "x", "spine", "chest");
  p.lean = clip.joints.root?.x ?? 0;
}
