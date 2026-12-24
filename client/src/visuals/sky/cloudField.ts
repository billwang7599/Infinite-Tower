/**
 * The clouds as a field in the world, in GLSL, shared by the sky's cloud pass and the ground's cloud shadows (so a
 * shadow lies under its cloud). Metres; the cover map tiles every MAP_M, drifting with the wind.
 */
import type { CloudLook } from "./cloudLook.js";

/** One tile of the cover map, in metres: its first octave makes clouds a couple of hundred metres across. */
export const CLOUD_MAP_M = 1800;
/** The puffs' block is laid over the world at two sizes, for a cloud's billows and for its crisp edge; both go into the
 * cover map's tile a whole number of times, so nothing jumps when the wind's drift wraps. */
export const CLOUD_PUFFS_M = { billow: CLOUD_MAP_M / 3, edge: CLOUD_MAP_M / 9 };
/** The wind, in metres a second, and the detail's own slower churn, so clouds slowly change as they drift. */
// Blowing the way the overworld's wind does (overworld/wind.ts: 0.8, 0.6).
export const CLOUD_WIND = { x: 3.6, z: 2.7, churnPerSec: 0.002 };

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

/**
 * Needs COVER_GLSL and `uniform highp sampler3D cloudPuffs; uniform float cloudChurn;`. `hf`: height in the layer, 0..1.
 * A cloud is a heap: the more cover over a spot, the higher it stands there, so its outline is a dome from the side as
 * well as from below; big billows are pushed into that, then small ones into its thin edge.
 */
export const DENSITY_GLSL = `
float cloudFar = 0.0; // 0 near, 1 where a cloud is too far off for its small puffs
vec3 cloudAt(vec3 p) { return vec3(p.x + cloudDrift.x * ${f(CLOUD_MAP_M)}, p.y, p.z + cloudDrift.y * ${f(CLOUD_MAP_M)}); }
// The cover without its finest octaves: stretched up through a cloud, those stood on its sides as streaks.
float cloudSmoothNoise(vec2 xz) {
  vec2 uv = xz / ${f(CLOUD_MAP_M)} + cloudDrift;
  return textureLod(cloudMap, uv, 3.0).r * 0.68 + textureLod(cloudMap, uv * 2.71 + vec2(0.37, 0.61), 3.6).r * 0.32;
}
float cloudHeapAt(vec3 p, out float hf) {
  hf = (p.y - cloudShape.y) / cloudShape.z;
  if (hf < 0.0 || hf > 1.0) return 0.0;
  float above = cloudSmoothNoise(p.xz) - cloudThreshold(cloudShape);
  if (above <= 0.0) return 0.0;
  float body = smoothstep(0.0, 0.3, above);
  float h = hf / mix(0.3, 1.0, body);
  // Its floor lifts toward its edges, so it's rounded underneath too.
  float floorAt = 0.16 * (1.0 - body);
  if (h >= 1.0 || hf <= floorAt) return 0.0;
  vec3 q = cloudAt(p) / ${f(CLOUD_PUFFS_M.billow)};
  float billow = textureLod(cloudPuffs, q + vec3(0.0, cloudChurn, 0.0), 0.0).r;
  float heap = sqrt(body) * sqrt(1.0 - h * h) * smoothstep(0.0, 0.14, hf - floorAt);
  return clamp((heap - (1.0 - billow) * 0.8) * 1.55, 0.0, 1.0);
}
// crease: 1 on a puff, 0 between two.
float cloudDensityAt(vec3 p, out float hf, out float crease) {
  crease = 1.0;
  float d = cloudHeapAt(p, hf);
  if (d <= 0.001) return 0.0;
  vec3 q = cloudAt(p) / ${f(CLOUD_PUFFS_M.edge)};
  q.y -= cloudChurn * 3.0;
  crease = textureLod(cloudPuffs, q, 0.0).r * 0.62 + textureLod(cloudPuffs, q * 3.0, 0.0).r * 0.38;
  // Far off, the small puffs are finer than the picture's texels and would be only a scribble.
  crease = mix(crease, 0.62, cloudFar);
  return clamp((d - (1.0 - crease) * 0.95 * (1.0 - 0.55 * d)) * 3.2, 0.0, 1.0);
}`;

/** The uniforms' values for a look: the vec4 `cloudShape`. */
export function cloudShape(look: CloudLook, cover: number | null = null): [number, number, number, number] {
  return [cover ?? look.cover, look.baseM, look.thicknessM, look.density];
}
