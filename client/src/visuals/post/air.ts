/**
 * What the air looks like this frame: its thickness from the place's mood (the scene's fog, set by the sky) and the
 * time of day (thicker at dawn and dusk, thinner by moonlight), its haze from the sky's colour and its glow from the
 * sun or moon. Each scene says how its air sits (places.ts): the overworld's camera looks down from high, the arena's
 * stands in it.
 */
import type { Camera } from "@babylonjs/core/Cameras/camera.js";
import type { TargetCamera } from "@babylonjs/core/Cameras/targetCamera.js";
import type { DirectionalLight } from "@babylonjs/core/Lights/directionalLight.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { dayFractionAt, sunHeightAt } from "../sky/daylight.js";
import type { AirState } from "./airFog.js";
import { airDensity } from "./scatter.js";

export interface AirSettings {
  /** × airDensity. */
  thickness: number;
  falloffM: number;
  baseY: number;
  /** × the sun's (or moon's) light scattered toward the eye. */
  sunGain: number;
  /** × the fog colour, given back where the fog thickens. */
  haze: number;
  /** How much of what the fog hides it dims (1: all, as real fog; less: the materials' own fog does the rest). */
  dim: number;
  /** × the shafts' extra light in the sunlit air (high and ultra). */
  shafts: number;
  /** No air this near the eye (airFog.ts). */
  clearM: number;
  /** If set, no air either until this far past what the camera looks at (the player), wherever it's zoomed. */
  clearPastTargetM?: number;
  /** The least half-width of a sun shadow's edge, as a share of the shadow map (softEdge.ts); none: Babylon's own. */
  shadowEdge?: number;
}

export function updateAir(scene: Scene, camera: Camera, body: DirectionalLight, s: AirSettings, out: AirState): void {
  const { altDeg, night } = sunHeightAt(dayFractionAt(Date.now()));
  out.density = s.thickness * airDensity({ sunAltDeg: altDeg, fogDensity: scene.fogDensity, night });
  out.falloffM = s.falloffM;
  out.baseY = s.baseY;
  out.sunGain = s.sunGain;
  out.dim = s.dim;
  const target = s.clearPastTargetM === undefined ? null : (camera as unknown as Partial<TargetCamera>).getTarget?.() ?? null;
  out.clearM = target ? Math.max(s.clearM, Vector3.Distance(camera.globalPosition, target) + s.clearPastTargetM!) : s.clearM;
  scene.fogColor.scaleToRef(s.haze, out.haze);
  out.eye.copyFrom(camera.globalPosition);
  out.toLight.copyFrom(body.direction).scaleInPlace(-1).normalize();
  body.diffuse.scaleToRef(body.intensity, out.light);
}
