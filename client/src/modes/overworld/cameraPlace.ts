/** Where the overworld's camera is and looks, from how it would sit (lens.ts) and the room it has (cameraRoom.ts). */
import type { Vec3 } from "@infinite-tower/shared";
import { orbitBack } from "../orbit.js";
import { viewPitch, type CameraRoom } from "./cameraRoom.js";
import { CAMERA_PITCH } from "./facing.js";
import { fovFor, type Orbit } from "./lens.js";

export interface CameraPlace {
  eye: Vec3;
  /** How far down it looks (below 0: up), and how much it takes in top to bottom. */
  viewRad: number;
  fovRad: number;
}

/** `focus`: the ground under the walker, as the camera follows them. `drawn`: the room, made steady. */
export function placeCamera(focus: Vec3, yawRad: number, wishRad: number, orbit: Orbit, drawn: CameraRoom): CameraPlace {
  const back = orbitBack(yawRad, 0), pivotY = focus.y + orbit.pivotTiles;
  const dist = Math.min(orbit.distanceTiles, drawn.distanceTiles);
  const out = dist * Math.cos(drawn.pitchRad) - drawn.shiftTiles, up = dist * Math.sin(drawn.pitchRad);
  const viewRad = Math.min(CAMERA_PITCH.maxRad, viewPitch(wishRad, Math.atan2(up, out)));
  return { eye: { x: focus.x + back.x * out, y: pivotY + up, z: focus.z + back.z * out }, viewRad, fovRad: fovFor(viewRad) };
}
