/**
 * The clouds as a field in the world, in GLSL, shared by the sky's cloud pass and the ground's cloud shadows (so a
 * shadow lies under its cloud). Metres; the cover map tiles every MAP_M, drifting with the wind.
 */
import type { CloudLook } from "./cloudLook.js";

/** One tile of the cover map, in metres: its first octave makes clouds a couple of hundred metres across. */
export const CLOUD_MAP_M = 1800;
/** The detail block's size in the world, in metres. */
export const CLOUD_DETAIL_M = 130;
/** The wind, in metres a second, and the detail's own slower churn, so clouds slowly change as they drift. */
// Blowing the way the overworld's wind does (overworld/wind.ts: 0.8, 0.6).
export const CLOUD_WIND = { x: 7.2, z: 5.4, churnPerSec: 0.004 };

const f = (v: number) => v.toFixed(4);

/** Needs: `uniform sampler2D cloudMap; uniform vec4 cloudShape; uniform vec2 cloudDrift;` (cover, base, thickness, density). */
export const COVER_GLSL = `
float cloudNoise(vec2 xz, sampler2D map, vec2 drift) {
  vec2 uv = xz / ${f(CLOUD_MAP_M)} + drift;
  return textureLod(map, uv, 0.0).r * 0.68 + textureLod(map, uv * 2.71 + vec2(0.37, 0.61), 0.0).r * 0.32;
}
float cloudThreshold(vec4 shape) { return mix(0.8, 0.2, shape.x); }
float cloudCover(vec2 xz, sampler2D map, vec4 shape, vec2 drift) {
  float thr = cloudThreshold(shape);
  return smoothstep(thr, thr + 0.2, cloudNoise(xz, map, drift));
}`;

/** Needs COVER_GLSL and `uniform highp sampler3D cloudDetail; uniform float cloudChurn;`. `hf`: height in the layer, 0..1.
 * A cloud narrows as it rises (heaps with round tops on a flat floor), its edges and top eaten by billowy detail. */
export const DENSITY_GLSL = `
float cloudShapeAt(vec3 p, out float hf) {
  hf = (p.y - cloudShape.y) / cloudShape.z;
  if (hf < 0.0 || hf > 1.0) return 0.0;
  float above = cloudNoise(p.xz, cloudMap, cloudDrift) - cloudThreshold(cloudShape);
  return clamp((above - 0.3 * hf * hf - 0.015) * 5.0, 0.0, 1.0) * smoothstep(0.0, 0.12, hf);
}
float cloudDensityAt(vec3 p, out float hf) {
  float d = cloudShapeAt(p, hf);
  if (d <= 0.001) return 0.0;
  vec3 q = p / ${f(CLOUD_DETAIL_M)} + vec3(cloudDrift.x * 3.0, cloudChurn, cloudDrift.y * 3.0);
  float puff = textureLod(cloudDetail, q, 0.0).r * 0.65 + textureLod(cloudDetail, q * 2.6, 0.0).r * 0.35;
  return clamp((d - puff * (0.6 - 0.35 * d + 0.25 * hf)) * 1.8, 0.0, 1.0);
}`;

/** The uniforms' values for a look: the vec4 `cloudShape`. */
export function cloudShape(look: CloudLook): [number, number, number, number] {
  return [look.cover, look.baseM, look.thicknessM, look.density];
}
