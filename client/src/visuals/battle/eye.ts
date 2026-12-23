import type { TargetCamera } from "@babylonjs/core/Cameras/targetCamera.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import type { Vec3 } from "@infinite-tower/shared";
import type { Stun } from "../../modes/battle/stun.js";

/** Turned on top of the view's own look (radians): the stun's kick and wobble, a hit-stop's kick, the shake. */
export interface EyeTurn { pitchRad: number; yawRad: number; rollRad: number }

const lookAt = new Vector3();
const isPlace = (v: Vec3) => Number.isFinite(v.x + v.y + v.z);

/**
 * The turn this frame: a hit-stop's kick and the shake always; a stun's kick and wobble only in first person, where
 * the view is your head. From behind you, your body shows the stun, and the view stays level.
 */
export function eyeTurn(
  stun: Pick<Stun, "pitchRad" | "rollRad">, kickRad: number, shake: { pitchRad: number; yawRad: number },
  firstPerson: boolean,
): EyeTurn {
  return {
    pitchRad: (firstPerson ? stun.pitchRad : 0) + kickRad + shake.pitchRad, yawRad: shake.yawRad,
    rollRad: firstPerson ? stun.rollRad : 0,
  };
}

/** The fight's camera at `eye`, looking at `at`, then turned by `turn`; level (no roll) unless `turn` rolls it. */
export function placeEye(camera: TargetCamera, eye: Vec3, at: Vec3, turn: EyeTurn): void {
  // A view that isn't a place keeps last frame's: setTarget scales the camera's own reference point by the distance
  // to the target, so a single NaN would stay in it, and the arena would draw white from then on, fight after fight.
  if (!isPlace(eye) || !isPlace(at) || !Number.isFinite(turn.pitchRad + turn.yawRad + turn.rollRad)) return;
  // Babylon only re-aims the camera's up when rotation.z changes, then keeps it: after a stun's roll ends at 0 the up
  // stays tipped forward by that frame's pitch, and once the view turns, that tip is sideways and slants the picture.
  // Taking the up from the rotation every frame keeps it level whenever the roll is 0.
  camera.updateUpVectorFromRotation = true;
  camera.position.set(eye.x, eye.y, eye.z);
  camera.setTarget(lookAt.set(at.x, at.y, at.z));
  camera.rotation.x += turn.pitchRad;
  camera.rotation.y += turn.yawRad;
  camera.rotation.z = turn.rollRad;
}
