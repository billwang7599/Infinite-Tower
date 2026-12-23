/**
 * Where the sun's (or moon's) shadow map looks, on the overworld: a square round what the camera looks at, sized by
 * how far the camera stands, instead of round every loaded chunk. That gives the shadows in view several times the
 * map's pixels (crisp tree and wall shadows, a soft edge that is a choice, not a smear). The square steps by whole
 * map texels as the camera moves, and its size by whole steps, so a shadow's edge never crawls or shimmers.
 */
import type { Vec3 } from "@infinite-tower/shared";

export const SUN_FRAME = {
  /** Half the square's side: at least this, m. */
  minRadiusM: 26,
  /** × the camera's distance from what it looks at. */
  radiusPerCameraM: 1.5,
  /** The radius steps by this, m. */
  radiusStepM: 4,
  /** How far up the light's way the shadow camera stands, m (casters taller than the view still count). */
  backM: 60,
} as const;

export interface SunFrame {
  /** Where the shadow camera stands. */
  position: Vec3;
  radiusM: number;
  minZ: number;
  maxZ: number;
}

const dot = (a: Vec3, b: Vec3) => a.x * b.x + a.y * b.y + a.z * b.z;
const norm = (v: Vec3): Vec3 => { const l = Math.hypot(v.x, v.y, v.z) || 1; return { x: v.x / l, y: v.y / l, z: v.z / l }; };
const cross = (a: Vec3, b: Vec3): Vec3 => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });

/** `toLight`: toward the sun or moon. `cameraM`: the camera's distance from `focus`. */
export function sunFrameAt(toLight: Vec3, focus: Vec3, cameraM: number, mapPx: number): SunFrame {
  const raw = Math.max(SUN_FRAME.minRadiusM, cameraM * SUN_FRAME.radiusPerCameraM);
  const radiusM = Math.ceil(raw / SUN_FRAME.radiusStepM) * SUN_FRAME.radiusStepM;
  // The light's own right and up, to snap the centre to whole texels across the map.
  const back = norm(toLight), helper = Math.abs(back.y) > 0.99 ? { x: 1, y: 0, z: 0 } : { x: 0, y: 1, z: 0 };
  const right = norm(cross(helper, back)), up = cross(back, right);
  const texel = (2 * radiusM) / mapPx;
  const snap = (v: number) => Math.round(v / texel) * texel;
  const r = snap(dot(focus, right)), u = snap(dot(focus, up)), d = dot(focus, back);
  const centre = {
    x: right.x * r + up.x * u + back.x * d, y: right.y * r + up.y * u + back.y * d, z: right.z * r + up.z * u + back.z * d,
  };
  const position = { x: centre.x + back.x * SUN_FRAME.backM, y: centre.y + back.y * SUN_FRAME.backM,
    z: centre.z + back.z * SUN_FRAME.backM };
  return { position, radiusM, minZ: 1, maxZ: SUN_FRAME.backM + radiusM * 1.5 };
}
