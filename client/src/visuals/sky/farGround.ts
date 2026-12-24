/**
 * What the last ground in sight looks like, for the sky dome to start from at the horizon (domeShader.ts), so there is
 * no line where the ground ends: the ground seen through the air (post/airFog.ts), then through the material's own fog,
 * and the shafts' extra over it (post/atmosphereShader.ts).
 */
import type { AirState } from "../post/airFog.js";
import { heightFogDepth } from "../post/scatter.js";

/** How far off it is, m, and how light the ground itself is there, as a share of the fog's colour. */
const FAR = { distanceM: 110, groundShare: 0.6 };

export interface FarGround {
  /** × the haze and × the fog's colour that make it up, mixed as the materials mix them (gamma space). */
  haze: number;
  fog: number;
  /** × the sun's glow in the air: mixed in with those, and laid over as the shafts are (linear). */
  sun: number;
  beams: number;
}

type FarAir = Pick<AirState, "density" | "falloffM" | "baseY" | "clearM" | "beams" | "beamsReachM"> & { eye: { y: number } };

export function farGround(air: FarAir, fogDensity: number, out: FarGround): FarGround {
  const eyeY = Math.max(air.eye.y, 0.5), dirY = -eyeY / FAR.distanceM;
  const through = (toM: number) =>
    Math.exp(-heightFogDepth(eyeY + dirY * air.clearM, dirY, Math.max(toM - air.clearM, 0), air));
  const seen = through(FAR.distanceM), fogSeen = Math.exp(-((fogDensity * FAR.distanceM) ** 2));
  out.haze = out.sun = fogSeen * (1 - seen);
  out.fog = fogSeen * seen * FAR.groundShare + 1 - fogSeen;
  out.beams = air.beams * (1 - through(air.beamsReachM));
  return out;
}
