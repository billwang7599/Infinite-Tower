import { Matrix, Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { PLAYER, type Vec3 } from "@infinite-tower/shared";
import { CAMERA_VIEWS } from "../../../modes/battle/camera.js";
import { orbitBack } from "../../../modes/orbit.js";
import { BLADE_FROM_M, holdingOf } from "../blade.js";
import type { PersonDrawing } from "../person/animation.js";
import { WEAPON_LOOKS } from "../weapons.js";
import { clipFor } from "./clip.js";

const rootToHolder = new Matrix(), rootTurn = new Quaternion(), rootAt = new Vector3(), ONE = Vector3.One();
const v = new Vector3(), blade = new Vector3();
const edge = new Vector3();

const fp = CAMERA_VIEWS.fp, back = orbitBack(0, fp.lockPitchRad);
/** As firstPerson.ts's POSED_FOR: the eye the view's arms are posed for, in the holder's frame, and where it looks. */
const EYE: Vec3 = { x: 0, y: PLAYER.height / 2 + fp.orbitHeightM + back.y * fp.distanceM, z: back.z * fp.distanceM };
const FORWARD: Vec3 = { x: -back.x, y: -back.y, z: -back.z };
/**
 * The whole blade stays this far (m) ahead of the eye, past the head's middle (the eye is `fp.distanceM` behind it); a
 * clip made for the body would swing it back over the shoulder, through the head. It eases toward the limit over
 * `softShare` of the blade's lean ahead, so it never stops dead.
 */
export const CLIP_VIEW = { clearM: 0.05, softShare: 0.25 } as const;

const dot = (a: Vec3, b: Vec3): number => a.x * b.x + a.y * b.y + a.z * b.z;

/** `way` (a unit vector) leant toward the view just enough that a blade along it from `hand` stays ahead of the eye. */
export function keptAhead(hand: Vec3, way: Vec3, lengthM: number): Vec3 {
  const ahead = dot(way, FORWARD);
  const handDepth = dot({ x: hand.x - EYE.x, y: hand.y - EYE.y, z: hand.z - EYE.z }, FORWARD);
  const least = (fp.distanceM + CLIP_VIEW.clearM - handDepth) / (BLADE_FROM_M + lengthM), soft = CLIP_VIEW.softShare;
  if (least <= -1 || ahead >= least + soft) return way;
  const leant = Math.min(1, least + soft * Math.exp((ahead - least) / soft - 1));
  const side = { x: way.x - FORWARD.x * ahead, y: way.y - FORWARD.y * ahead, z: way.z - FORWARD.z * ahead };
  const sideM = Math.hypot(side.x, side.y, side.z);
  if (sideM < 1e-9) return FORWARD;
  const across = Math.sqrt(1 - leant * leant) / sideM;
  return {
    x: FORWARD.x * leant + side.x * across, y: FORWARD.y * leant + side.y * across,
    z: FORWARD.z * leant + side.z * across,
  };
}

/**
 * Your own swing in first person from its clip: the same moment the body plays (person/pose.ts put it in the pose,
 * in the root's frame), moved to the holder's frame the view's arms are posed in, its blade kept ahead of your eye.
 * Null with no clip.
 */
export function clipInView(p: PersonDrawing): { hand: Vec3; holding: Quaternion; set: number } | null {
  const pose = p.pose, model = p.model;
  if (!pose?.swing || !model || !pose.edge || !clipFor(pose.swing.at, p.bladeSide)) return null;
  // The root's frame as posed, not as its joints have eased so far: your body isn't drawn in first person, and the
  // view's arms then keep in step with the fight (after a hit-stop too).
  const r = pose.joints.root;
  Matrix.ComposeToRef(ONE, Quaternion.RotationYawPitchRollToRef(r.y, r.x, r.z, rootTurn), rootAt.set(0, pose.rootY, 0),
    rootToHolder);
  const hand = Vector3.TransformCoordinatesToRef(v.set(pose.hand.x, pose.hand.y, pose.hand.z), rootToHolder, v);
  Vector3.TransformNormalToRef(blade.set(pose.blade.x, pose.blade.y, pose.blade.z), rootToHolder, blade).normalize();
  Vector3.TransformNormalToRef(edge.set(pose.edge.x, pose.edge.y, pose.edge.z), rootToHolder, edge).normalize();
  const lengthM = p.blade ? WEAPON_LOOKS[p.blade.weapon].blade.lengthM : 0;
  const way = keptAhead(hand, blade, lengthM), along = dot(edge, way);
  const e = { x: edge.x - way.x * along, y: edge.y - way.y * along, z: edge.z - way.z * along };
  const eM = Math.hypot(e.x, e.y, e.z) || 1, flat = { x: e.x / eM, y: e.y / eM, z: e.z / eM };
  const holding = holdingOf(way, flat, new Quaternion());
  return { hand: { x: hand.x, y: hand.y, z: hand.z }, set: pose.swing.set, holding };
}
