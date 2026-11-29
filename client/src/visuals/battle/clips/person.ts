import type { Way } from "@infinite-tower/shared";
import { BATTLE_BUILDS } from "../../../gfx/look/body.js";
import type { PersonBuild } from "../person/model.js";
import type { PersonPose, PosedJoint } from "../person/pose.js";
import { M_PER_PX } from "../person/skeleton.js";
import { cutStart, edgeLeading, wayCut } from "../weapons.js";
import type { ClipSample } from "./clip.js";

const TURNING: readonly PosedJoint[] = ["hips", "spine", "chest", "neck"];

/** The clips' body (the medium one): its sword shoulder out from its middle, in arm reaches. */
const CLIP_SHOULDER_REACHES = 7 / 13.2;
const CLIP_BODY = BATTLE_BUILDS.medium;
/** A body broader than the clips' (its waist and arm, m) holds a two-handed hilt this many times as much further out. */
const BROADER_AHEAD = 0;

/**
 * Puts a swing clip's moment on a person's pose: the hand from the sword shoulder, the blade, the body's joints, its
 * turn (about y) `turnShare` as far. A two-handed clip's hilt rides before the chest's middle, so `fromMiddle` of the
 * way it's placed from there instead, in the body's own reach (a broad body's shoulder would carry it to the side),
 * and held further out by as much as the body is broader than the clips'.
 */
export function poseFromClip(p: PersonPose, clip: ClipSample & { set: number }, b: PersonBuild, side: 1 | -1,
  way: Way, turnShare = 1, fromMiddle = 0): void {
  const { hand, blade } = clip;
  const shoulderM = b.shoulderM + (CLIP_SHOULDER_REACHES * b.reachM - b.shoulderM) * fromMiddle;
  const broaderM = b.waistM + b.armM - (CLIP_BODY.waist + CLIP_BODY.arm) * M_PER_PX;
  p.hand = { x: side * shoulderM + hand.x * b.reachM, y: b.shoulderY + hand.y * b.reachM,
    z: hand.z * b.reachM + BROADER_AHEAD * broaderM * fromMiddle };
  p.blade = blade;
  p.edge = edgeLeading(blade, cutStart(wayCut(way, true)));
  // The body eases in from where it was as the arms do, over the swing's first moment.
  for (const [name, r] of Object.entries(clip.joints) as [PosedJoint, PersonPose["joints"][PosedJoint]][]) {
    const was = p.joints[name], k = clip.set, y = TURNING.includes(name) ? r.y * turnShare : r.y;
    p.joints[name] = { x: was.x + (r.x - was.x) * k, y: was.y + (y - was.y) * k, z: was.z + (r.z - was.z) * k };
  }
  if (p.swing) p.swing.set = clip.set;
}
