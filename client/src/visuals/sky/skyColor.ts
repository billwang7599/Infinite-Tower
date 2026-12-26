/**
 * The sky's colour for a direction, in GLSL, for other shaders (water's reflections, anything that shows the sky):
 * the same gradient, sunrise and sunset, sun halo and flat clouds as the dome draws (no stars or discs). Below the
 * horizon it's `horizon`, which the sky keeps equal to the scene's fog colour.
 *
 * Use: put SKY_COLOR_GLSL in a fragment shader after declaring SKY_COLOR_UNIFORMS (and add SKY_COLOR_UNIFORM_NAMES and
 * the sampler "skyCloudMap" to the effect), bind each frame with `sky.colorUniforms` (bindSkyColor below), then call
 * `skyColorAt(dir)` with a world direction. `skyColorAt` needs an eye height only for the clouds: it takes 0.
 */
import type { Effect } from "@babylonjs/core/Materials/effect.js";
import type { BaseTexture } from "@babylonjs/core/Materials/Textures/baseTexture.js";
import type { Color3 } from "@babylonjs/core/Maths/math.color.js";
import type { Vector2, Vector3, Vector4 } from "@babylonjs/core/Maths/math.vector.js";
import { COVER_GLSL } from "./cloudField.js";

export const SKY_COLOR_UNIFORM_NAMES = [
  "skyHorizon", "skyZenith", "skyToSun", "skyGlow", "skyNight", "skyCloudShape", "skyCloudDrift", "skyCloudLit",
  "skyCloudShade", "skyLightColor", "skyToLight",
] as const;

export const SKY_COLOR_UNIFORMS = `
uniform vec3 skyHorizon;
uniform vec3 skyZenith;
uniform vec3 skyToSun;
uniform vec3 skyGlow;
uniform float skyNight;
uniform vec4 skyCloudShape;
uniform vec2 skyCloudDrift;
uniform vec3 skyCloudLit;
uniform vec3 skyCloudShade;
uniform vec3 skyLightColor;
uniform vec3 skyToLight;
uniform sampler2D skyCloudMap;`;

/** The gradient alone, by explicit arguments (the dome calls this too). */
export const SKY_GRADIENT_GLSL = `
vec3 skyGradient(vec3 d, vec3 horizon, vec3 zenith, vec3 toSun, vec3 glow, float night) {
  float up = clamp(d.y, 0.0, 1.0);
  vec3 c = mix(horizon, zenith, sqrt(up));
  float sunH = toSun.y;
  vec2 dh = normalize(d.xz + vec2(1e-5)), sh = normalize(toSun.xz + vec2(1e-5));
  float az = dot(dh, sh) * 0.5 + 0.5;
  // Sunrise and sunset: a burning band low toward the sun, a rose belt in the afterglow opposite it.
  float twilight = smoothstep(-0.22, -0.02, sunH) * (1.0 - smoothstep(0.08, 0.4, sunH));
  vec3 burn = mix(vec3(0.5, 0.2, 0.35) * 0.35, vec3(0.8, 0.4, 0.14), az * az * az);
  // The air itself turns gold there first, or the burning was laid over a pale sky and came out cream.
  c *= mix(vec3(1.0), vec3(1.02, 0.7, 0.36), twilight * az * az * exp(-up * 2.2));
  c += twilight * burn * exp(-up * 6.0);
  float belt = exp(-pow((d.y - 0.1) / 0.07, 2.0)) * pow(1.0 - az, 2.0);
  c += twilight * belt * vec3(0.5, 0.28, 0.4) * 0.6;
  c *= mix(vec3(1.0), vec3(0.82, 0.88, 1.06),
    twilight * pow(1.0 - az, 2.0) * smoothstep(0.0, 0.06, d.y) * (1.0 - smoothstep(0.06, 0.2, d.y)));
  // The deep blue overhead by day.
  c *= mix(vec3(1.0), vec3(0.86, 0.93, 1.08), smoothstep(0.1, 0.6, sunH) * up * (1.0 - night));
  float s = max(dot(d, toSun), 0.0);
  float haze = (0.05 + 0.3 * s * s * s) * (1.0 - up) * (1.0 - up);
  // Round the sun: a wide soft glow, then a bright heart.
  c += glow * mix(vec3(1.0), vec3(1.0, 0.8, 0.5), twilight) * (haze + 0.12 * s * s * s + 0.3 * pow(s, 14.0) + 0.5 * pow(s, 90.0));
  // Under the horizon the glow sinks into the fog's colour, so past the last ground there's no line across the view.
  return mix(horizon, c, smoothstep(-0.22, 0.0, d.y));
}`;

export const SKY_COLOR_GLSL = `
${COVER_GLSL}
${SKY_GRADIENT_GLSL}
vec3 skyColorAt(vec3 d) {
  vec3 c = skyGradient(d, skyHorizon, skyZenith, skyToSun, skyGlow, skyNight);
  if (d.y <= 0.005) return c;
  float t = (skyCloudShape.y + skyCloudShape.z * 0.35) / d.y;
  vec2 xz = d.xz * t;
  float cover = cloudCover(xz, skyCloudMap, skyCloudShape, skyCloudDrift);
  float mu = max(dot(d, skyToLight), 0.0);
  vec3 cloud = mix(skyHorizon * skyCloudShade, skyZenith, 0.4) + skyLightColor * skyCloudLit * (0.5 + 0.6 * mu * mu);
  float a = cover * 0.85 * smoothstep(0.0, 0.15, d.y);
  return mix(c, cloud, a);
}`;

/** The values to bind, kept current by the sky every frame. */
export interface SkyColorUniforms {
  horizon: Color3; zenith: Color3; toSun: Vector3; glow: Color3; night: number;
  cloudShape: Vector4; cloudDrift: Vector2; cloudLit: Color3; cloudShade: Color3; lightColor: Color3;
  toLight: Vector3; cloudMap: BaseTexture;
}

export function bindSkyColor(effect: Effect, u: SkyColorUniforms): void {
  effect.setColor3("skyHorizon", u.horizon);
  effect.setColor3("skyZenith", u.zenith);
  effect.setVector3("skyToSun", u.toSun);
  effect.setColor3("skyGlow", u.glow);
  effect.setFloat("skyNight", u.night);
  effect.setVector4("skyCloudShape", u.cloudShape);
  effect.setVector2("skyCloudDrift", u.cloudDrift);
  effect.setColor3("skyCloudLit", u.cloudLit);
  effect.setColor3("skyCloudShade", u.cloudShade);
  effect.setColor3("skyLightColor", u.lightColor);
  effect.setVector3("skyToLight", u.toLight);
  effect.setTexture("skyCloudMap", u.cloudMap);
}
