/**
 * One wind for every plant: a steady sway plus gusts, soft bands of stronger wind that travel across the land the way
 * the wind blows, so a field ripples in waves and the trees and flowers in it move with the same gust. The GLSL and the
 * TypeScript below are the same sums (the tests check the TypeScript's, the shaders run the GLSL's).
 */

export const WIND = {
  /** Unit way the wind blows, on the ground (x, z). */
  dirX: 0.8,
  dirZ: 0.6,
  /** How fast a gust's band travels, tiles a second. */
  gustSpeed: 3.2,
  /** Distance between gust bands along the wind, tiles. */
  gustSpacing: 14,
  /** Across the wind the bands bend this much (tiles of shift per tile), so they aren't straight lines. */
  gustBend: 0.18,
  /** The lean all plants keep, as a share of a full gust. */
  calm: 0.25,
  /** Flutter: a quick small shake on top, its rate per second. */
  flutterRate: 2.3,
  flutterShare: 0.18,
};

/** Seconds the wind clock runs before it wraps; large, so the wrap is rare and the float stays precise. */
export const WIND_LOOP_SEC = 3600;

export const windTime = (nowMs: number) => (nowMs / 1000) % WIND_LOOP_SEC;

const f = (x: number) => x.toFixed(4);

/**
 * `windAt(vec2 xz, float t)`: x is the lean (0 calm to about 1 at a gust's peak, always ahead of the wind), y the
 * flutter (-1..1). Smooth everywhere, so nothing pops.
 */
export const WIND_GLSL = `
vec2 windAt(vec2 xz, float t) {
  vec2 windDir = vec2(${f(WIND.dirX)}, ${f(WIND.dirZ)});
  float along = dot(xz, windDir), across = dot(xz, vec2(-windDir.y, windDir.x));
  float band = (along - t * ${f(WIND.gustSpeed)} + sin(across * ${f(WIND.gustBend)}) * 3.0) / ${f(WIND.gustSpacing)};
  float wave = 0.5 + 0.5 * sin(band * 6.2832);
  float gust = wave * wave * wave * (0.6 + 0.4 * sin(across * 0.07 + t * 0.11));
  float lean = ${f(WIND.calm)} + (1.0 - ${f(WIND.calm)}) * gust;
  float flutter = sin(t * ${f(WIND.flutterRate)} + along * 1.7 + across * 0.9) * (0.4 + 0.6 * gust);
  return vec2(lean, flutter);
}
`;

/** The GLSL's windAt, for tests and for anything the CPU moves. */
export function windAt(x: number, z: number, t: number): { lean: number; flutter: number } {
  const along = x * WIND.dirX + z * WIND.dirZ, across = -x * WIND.dirZ + z * WIND.dirX;
  const band = (along - t * WIND.gustSpeed + Math.sin(across * WIND.gustBend) * 3) / WIND.gustSpacing;
  const wave = 0.5 + 0.5 * Math.sin(band * 6.2832);
  const gust = wave * wave * wave * (0.6 + 0.4 * Math.sin(across * 0.07 + t * 0.11));
  const lean = WIND.calm + (1 - WIND.calm) * gust;
  const flutter = Math.sin(t * WIND.flutterRate + along * 1.7 + across * 0.9) * (0.4 + 0.6 * gust);
  return { lean, flutter };
}
