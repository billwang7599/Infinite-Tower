/**
 * The light shafts' two shaders (high and ultra). `atmoShafts` (half the screen's size) marches the air between the
 * eye and what's seen through the sun's (or moon's) shadow map: the materials' air (airFog.ts) already lights all of
 * it, so this takes the glow away where the air is in shade and adds a little more where it's lit, and trees, houses
 * and walls cut beams out of the haze. `atmoComposite` lays it over the scene before bloom and tone mapping,
 * smoothing the march's dither away. Written for this game from the textbook shadow-map ray march.
 */
import { Effect } from "@babylonjs/core/Materials/effect.js";
import { AIR_GLSL } from "./airFog.js";
import { ATMOSPHERE } from "./scatter.js";

/** The most steps any tier marches: the step count itself is a uniform, so a tier change never recompiles. */
export const MAX_SHAFT_STEPS = Math.max(...Object.values(ATMOSPHERE).map((c) => c.shaftSteps));

Effect.ShadersStore["atmoShaftsFragmentShader"] = `
precision highp float;
varying vec2 vUV;
uniform sampler2D depthSampler;
uniform highp sampler2DShadow shadowSampler;
uniform vec2 depthSize;
uniform mat4 invView;
uniform mat4 lightMatrix;
uniform vec2 frustum;
uniform vec3 eye;
uniform vec3 toLight;
uniform vec3 lightColor;
uniform vec4 air;
uniform vec3 march;
uniform float clearM;
${AIR_GLSL}
float lit(vec3 p) {
  vec4 l = lightMatrix * vec4(p, 1.0);
  vec3 uvd = 0.5 * l.xyz / l.w + 0.5;
  if (uvd.x < 0.0 || uvd.x > 1.0 || uvd.y < 0.0 || uvd.y > 1.0 || uvd.z > 1.0) return 1.0;
  return texture(shadowSampler, vec3(uvd.xy, clamp(uvd.z, 0.0, 0.99999994)));
}
// march: steps, reach (m), the extra in lit air.
void main(void) {
  float z = texelFetch(depthSampler, ivec2(vUV * depthSize), 0).r;
  vec3 view = vec3((vUV * 2.0 - 1.0) * frustum, 1.0);
  float dist = z > 0.0 ? z * length(view) : march.y;
  vec3 dir = normalize((invView * vec4(view, 0.0)).xyz);
  float near = max(min(dist, march.y) - clearM, 0.0);
  int steps = int(march.x);
  float stepM = near / march.x;
  // Interleaved gradient noise: a different start per pixel, smoothed out by the composite.
  float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  float through = 1.0, sunlit = 0.0, all = 0.0;
  for (int i = 0; i < MAX_STEPS; i++) {
    if (i >= steps) break;
    vec3 p = eye + dir * (clearM + (float(i) + jitter) * stepM);
    float scatter = 1.0 - exp(-air.x * exp(-(p.y - air.z) / air.y) * stepM);
    sunlit += lit(p) * through * scatter;
    all += through * scatter;
    through *= 1.0 - scatter;
  }
  // On the ground the material air already holds the evenly lit glow: add the beams' extra over it. The sky must stay
  // the horizon's colour (scene.fogColor, which the sky dome meets), so there only what's shadowed is taken away: rays
  // cut into the sky by what stands before the sun, never a lifted band above the tree line.
  float extra = z > 0.0 ? sunlit * march.z - all : (sunlit - all) * march.z;
  vec3 glow = airSun(lightColor, dot(dir, toLight), air.w);
  gl_FragColor = vec4(glow * extra, 1.0);
}`;

Effect.ShadersStore["atmoCompositeFragmentShader"] = `
precision highp float;
varying vec2 vUV;
uniform sampler2D textureSampler;
uniform sampler2D shaftSampler;
uniform vec2 shaftTexel;
uniform float strength;
void main(void) {
  vec4 color = texture2D(textureSampler, vUV);
  vec2 o = shaftTexel * 0.75;
  vec3 s = texture2D(shaftSampler, vUV).rgb * 2.0
    + texture2D(shaftSampler, vUV + vec2(o.x, o.y)).rgb + texture2D(shaftSampler, vUV + vec2(-o.x, o.y)).rgb
    + texture2D(shaftSampler, vUV + vec2(o.x, -o.y)).rgb + texture2D(shaftSampler, vUV + vec2(-o.x, -o.y)).rgb;
  // Opaque, as the pipeline after it would leave it: a fighter or a leaf drawn with alpha mustn't let the page through.
  // Air in shade takes the glow back, but never more than this share of what's there: it's laid over what's already
  // mixed and fogged, and would cut black holes in a misty wood.
  gl_FragColor = vec4(max(color.rgb + s * (strength / 6.0), color.rgb * 0.45), 1.0);
}`;
