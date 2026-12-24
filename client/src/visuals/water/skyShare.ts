/**
 * The sky a scene's water mirrors: the dome's own gradient and drifting clouds (sky/skyColor.ts), handed over by
 * whoever holds the scene's sky. Without one (a studio, a test) the water mirrors a plain sky made from the fog.
 */
import type { Scene } from "@babylonjs/core/scene.js";
import type { ThinTexture } from "@babylonjs/core/Materials/Textures/thinTexture.js";
import type { UniformBuffer } from "@babylonjs/core/Materials/uniformBuffer.js";
import { COVER_GLSL } from "../sky/cloudField.js";
import { SKY_GRADIENT_GLSL, type SkyColorUniforms } from "../sky/skyColor.js";

const SKIES = new WeakMap<Scene, SkyColorUniforms>();

export const mirrorSky = (scene: Scene, sky: SkyColorUniforms): void => { SKIES.set(scene, sky); };

/** The plain sky's zenith, × the fog's colour. */
const PLAIN_ZENITH = { r: 0.62, g: 0.8, b: 1.12 };
/** Water mirrors the sky as if it looked this much lower: straight down it would show only the zenith's deepest
 * blue, where rippled water gathers the pale sky all round. */
const LOOK_LOWER = 0.22;
/** How much of a cloud's cover the water shows, by day. */
const CLOUD_SHARE = 0.75;

export const SKY_SHARE_UNIFORMS = `uniform vec3 waterZenith;
uniform vec4 waterSkySun;
uniform vec3 waterSkyGlow;
uniform vec4 waterCloudShape;
uniform vec4 waterCloudDrift;
uniform vec3 waterCloudLit;`;

export const SKY_SHARE_UBO = [
  { name: "waterZenith", size: 3, type: "vec3" }, { name: "waterSkySun", size: 4, type: "vec4" },
  { name: "waterSkyGlow", size: 3, type: "vec3" }, { name: "waterCloudShape", size: 4, type: "vec4" },
  { name: "waterCloudDrift", size: 4, type: "vec4" }, { name: "waterCloudLit", size: 3, type: "vec3" },
];

export const SKY_SHARE_SAMPLERS = ["waterCloudMap"];

// The clouds' shadow plugin puts the same helpers in the same shader, so these go by names of their own.
const own = (glsl: string) => glsl.replace(/\bcloud(Noise|Threshold|Cover)\b/g, "waterCloud$1").replace(/\bskyGradient\b/g, "waterSkyGradient");

/** waterSkySun: toward the sun, the night in w. waterSkyAt: the sky's light from a world
 * direction, its clouds from a calmer one, so a cloud stays a soft shape on rippled water. */
export const SKY_SHARE_FRAGMENT = `
uniform sampler2D waterCloudMap;
${own(COVER_GLSL)}
${own(SKY_GRADIENT_GLSL)}
vec3 waterSkyAt(vec3 dir, vec3 cloudDir) {
  float up = max(abs(dir.y), 0.05);
  vec3 d = normalize(vec3(dir.x, up * ${LOOK_LOWER.toFixed(2)}, dir.z));
  vec3 c = waterSkyGradient(d, waterSky, waterZenith, waterSkySun.xyz, waterSkyGlow, waterSkySun.w);
  // A soft ceiling, as the dome's own: a low sun's burning sky keeps its colour instead of clipping to white.
  float top = max(c.r, max(c.g, c.b));
  c *= min(1.0, (0.7 + 0.15 * (1.0 - exp(-max(top - 0.7, 0.0) * 4.0))) / max(top, 0.0001));
  float cloudUp = max(abs(cloudDir.y), 0.05);
  float cover = waterCloudCover(cloudDir.xz * (waterCloudShape.y / cloudUp), waterCloudMap, waterCloudShape, waterCloudDrift.xy);
  return mix(c, waterCloudLit, cover * waterCloudDrift.z * smoothstep(0.03, 0.25, up));
}`;

export function bindSky(ubo: UniformBuffer, scene: Scene, stand: ThinTexture): void {
  const sky = SKIES.get(scene), fog = scene.fogColor;
  ubo.updateColor3("waterSky", fog);
  if (!sky) {
    ubo.updateFloat3("waterZenith", fog.r * PLAIN_ZENITH.r, fog.g * PLAIN_ZENITH.g, fog.b * PLAIN_ZENITH.b);
    ubo.updateFloat4("waterSkySun", 0, 1, 0, 0);
    ubo.updateFloat3("waterSkyGlow", 0, 0, 0);
    ubo.updateFloat4("waterCloudShape", 0, 200, 200, 0);
    ubo.updateFloat4("waterCloudDrift", 0, 0, 0, 0);
    ubo.updateFloat3("waterCloudLit", fog.r, fog.g, fog.b);
    ubo.setTexture("waterCloudMap", stand);
    return;
  }
  const { zenith: z, toSun: s, glow: g, cloudShape: c, cloudDrift: d, cloudLit, cloudShade, lightColor: l } = sky;
  ubo.updateFloat3("waterZenith", z.r, z.g, z.b);
  ubo.updateFloat4("waterSkySun", s.x, s.y, s.z, sky.night);
  ubo.updateFloat3("waterSkyGlow", g.r, g.g, g.b);
  ubo.updateFloat4("waterCloudShape", c.x, c.y, c.z, c.w);
  ubo.updateFloat4("waterCloudDrift", d.x, d.y, CLOUD_SHARE, 0);
  // A cloud as the flat sky draws it (skyColorAt), from below: its shaded floor and a share of the sun through it.
  const lit = (fogC: number, shade: number, top: number, light: number, own: number) =>
    Math.min(0.9, (fogC * shade) * 0.6 + top * 0.4 + light * own * 0.6);
  ubo.updateFloat3("waterCloudLit", lit(fog.r, cloudShade.r, z.r, l.r, cloudLit.r), lit(fog.g, cloudShade.g, z.g, l.g, cloudLit.g),
    lit(fog.b, cloudShade.b, z.b, l.b, cloudLit.b));
  ubo.setTexture("waterCloudMap", sky.cloudMap);
}
