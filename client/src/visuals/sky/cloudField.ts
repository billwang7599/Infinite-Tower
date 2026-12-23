/**
 * The clouds as a field in the world, in GLSL, shared by the sky's cloud pass and the ground's cloud shadows (so a
 * shadow lies under its cloud). Metres; the cover map tiles every MAP_M, drifting with the wind.
 */
import type { CloudLook } from "./cloudLook.js";

/** One tile of the cover map, in metres: its first octave makes clouds a couple of hundred metres across. */
export const CLOUD_MAP_M = 1800;
/** The detail block's size in the world, in metres. */
export const CLOUD_DETAIL_M = 220;
/** The wind, in metres a second, and the detail's own slower churn, so clouds slowly change as they drift. */
// Blowing the way the overworld's wind does (overworld/wind.ts: 0.8, 0.6).
export const CLOUD_WIND = { x: 7.2, z: 5.4, churnPerSec: 0.004 };

const f = (v: number) => v.toFixed(4);

/** Needs: `uniform sampler2D cloudMap; uniform vec4 cloudShape; uniform vec2 cloudDrift;` (cover, base, thickness, density). */
export const COVER_GLSL = `
float cloudCover(vec2 xz, sampler2D map, vec4 shape, vec2 drift) {
  vec2 uv = xz / ${f(CLOUD_MAP_M)} + drift;
  float n = texture(map, uv).r * 0.68 + texture(map, uv * 2.71 + vec2(0.37, 0.61)).r * 0.32;
  float thr = mix(0.8, 0.2, shape.x);
  return smoothstep(thr, thr + 0.2, n);
}`;

/** Needs COVER_GLSL and `uniform highp sampler3D cloudDetail; uniform float cloudChurn;`. `hf`: height in the layer, 0..1. */
export const DENSITY_GLSL = `
float cloudShapeAt(vec3 p, out float hf) {
  hf = (p.y - cloudShape.y) / cloudShape.z;
  float c = cloudCover(p.xz, cloudMap, cloudShape, cloudDrift);
  float top = 0.25 + 0.8 * c;
  return c * smoothstep(0.0, 0.1, hf) * (1.0 - smoothstep(top - 0.4, top, hf));
}
float cloudDensityAt(vec3 p, out float hf) {
  float d = cloudShapeAt(p, hf);
  if (d <= 0.001) return 0.0;
  vec3 q = p / ${f(CLOUD_DETAIL_M)} + vec3(cloudDrift.x * 3.0, cloudChurn, cloudDrift.y * 3.0);
  float puff = texture(cloudDetail, q).r * 0.7 + texture(cloudDetail, q * 2.3).r * 0.3;
  // Eaten most at the edges and the bottom: thin wisps outside, round heaps on a flatter floor.
  return clamp((d - puff * (0.55 - 0.3 * d) - 0.05 * (1.0 - hf)) * 2.2, 0.0, 1.0);
}`;

/** The uniforms' values for a look: the vec4 `cloudShape`. */
export function cloudShape(look: CloudLook): [number, number, number, number] {
  return [look.cover, look.baseM, look.thicknessM, look.density];
}
