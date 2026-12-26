import type { TargetCamera } from "@babylonjs/core/Cameras/targetCamera.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import type { Vec3 } from "@infinite-tower/shared";

/** Turned on top of the view's own look (radians): a hit-stop's kick, the shake. */
export interface EyeTurn { pitchRad: number; yawRad: number }

const lookAt = new Vector3();
const isPlace = (v: Vec3) => Number.isFinite(v.x + v.y + v.z);

/** The turn this frame: a hit-stop's kick and the shake. Your body shows a stun, so the view stays level. */
export function eyeTurn(kickRad: number, shake: { pitchRad: number; yawRad: number }): EyeTurn {
  return { pitchRad: kickRad + shake.pitchRad, yawRad: shake.yawRad };
}

/** The fight's camera at `eye`, looking at `at`, then turned by `turn`; always level (no roll). */
export function placeEye(camera: TargetCamera, eye: Vec3, at: Vec3, turn: EyeTurn): void {
  // A view that isn't a place keeps last frame's: setTarget scales the camera's own reference point by the distance
  // to the target, so a single NaN would stay in it, and the arena would draw white from then on, fight after fight.
  if (!isPlace(eye) || !isPlace(at) || !Number.isFinite(turn.pitchRad + turn.yawRad)) return;
  // Babylon only re-aims the camera's up when rotation.z changes, then keeps it, tipped by that frame's pitch: once
  // the view turns, the tip is sideways and slants the picture. Taking the up from the rotation every frame keeps it level.
  camera.updateUpVectorFromRotation = true;
  camera.position.set(eye.x, eye.y, eye.z);
  camera.setTarget(lookAt.set(at.x, at.y, at.z));
  camera.rotation.x += turn.pitchRad;
  camera.rotation.y += turn.yawRad;
  camera.rotation.z = 0;
}
