/** The cloud pass's two fragment shaders: painted layers (medium) and a raymarch (high, ultra). */
import { COVER_GLSL, DENSITY_GLSL } from "./cloudField.js";

const HEAD = `
precision highp float;
precision highp sampler3D;
varying vec2 vUV;
uniform sampler2D cloudMap;
uniform highp sampler3D cloudDetail;
uniform vec4 cloudShape;
uniform vec2 cloudDrift;
uniform float cloudChurn;
uniform mat4 eyeTurn;
uniform vec2 tanHalf;
uniform vec3 eye;
uniform vec3 toLight;
uniform vec3 lightColor;
uniform vec3 skyTop;
uniform vec3 skyLow;
uniform vec3 litTint;
uniform vec3 shadeTint;
${COVER_GLSL}
vec3 viewRay() {
  vec2 ndc = vUV * 2.0 - 1.0;
  return normalize((eyeTurn * vec4(ndc * tanHalf, 1.0, 0.0)).xyz);
}
// Forward-scattering (the silver lining looking toward the sun) and a little back-scattering.
float phase(float c) {
  float g1 = 0.6, g2 = -0.25;
  float a = (1.0 - g1 * g1) / pow(1.0 + g1 * g1 - 2.0 * g1 * c, 1.5);
  float b = (1.0 - g2 * g2) / pow(1.0 + g2 * g2 - 2.0 * g2 * c, 1.5);
  return 0.08 * mix(b, a, 0.55) + 0.35;
}
// Far clouds sink into the horizon's haze, so the sky meets the fog with no line.
vec4 hazed(vec3 lit, float alpha, float dist, vec3 rd) {
  float h = 1.0 - exp(-dist * 0.00045) * smoothstep(0.0, 0.12, rd.y);
  return vec4(mix(lit, skyLow * alpha, h), alpha * (1.0 - 0.35 * h));
}`;

export const LAYERED_SHADER = `${HEAD}
void main(void) {
  vec3 rd = viewRay();
  if (rd.y < 0.005) { gl_FragColor = vec4(0.0); return; }
  float baseY = cloudShape.y + cloudShape.z * 0.35;
  float t = (baseY - eye.y) / rd.y;
  vec2 xz = eye.xz + rd.xz * t;
  float c = cloudCover(xz, cloudMap, cloudShape, cloudDrift);
  // Fake light: how much cloud lies between here and the sun shades it; a thin edge glows.
  vec2 towardSun = toLight.xz / max(toLight.y, 0.2) * cloudShape.z * 0.5;
  float c2 = cloudCover(xz + towardSun, cloudMap, cloudShape, cloudDrift);
  float puff = texture(cloudMap, xz / 260.0 + cloudDrift * 4.0).r;
  float lit = clamp(1.05 - c2 * 0.85 + (puff - 0.5) * 0.4, 0.0, 1.0);
  float mu = dot(rd, toLight);
  vec3 ambient = mix(skyLow * shadeTint, skyTop, 0.35 + 0.3 * puff);
  vec3 col = ambient + lightColor * litTint * lit * phase(mu) * 1.6 + lightColor * (1.0 - c) * phase(mu) * 0.8;
  float alpha = c * (0.75 + 0.25 * puff) * min(1.0, cloudShape.w * 20.0);
  vec4 low = hazed(col * alpha, alpha, t, rd);
  // A high, thin veil of streaks.
  float th = (cloudShape.y + cloudShape.z * 2.5 - eye.y) / rd.y;
  vec2 cxz = (eye.xz + rd.xz * th) * vec2(1.0, 4.0);
  float wisp = smoothstep(0.55, 0.9, texture(cloudMap, cxz / 5200.0 + cloudDrift * 0.5).r) * 0.35 * cloudShape.x;
  vec4 high = hazed((skyTop * 0.6 + lightColor * litTint * 0.9 * phase(mu)) * wisp, wisp, th, rd);
  gl_FragColor = vec4(low.rgb + high.rgb * (1.0 - low.a), 1.0 - (1.0 - low.a) * (1.0 - high.a));
}`;

export function marchedShader(steps: number, lightSteps: number): string {
  return `${HEAD}
${DENSITY_GLSL}
float lightDepth(vec3 p) {
  float od = 0.0, step = cloudShape.z * 0.12, hf;
  for (int k = 0; k < ${lightSteps}; k++) {
    p += toLight * step;
    od += cloudShapeAt(p, hf) * step;
    step *= 1.6;
  }
  return od;
}
void main(void) {
  vec3 rd = viewRay();
  if (rd.y < 0.005) { gl_FragColor = vec4(0.0); return; }
  float t0 = max(0.0, (cloudShape.y - eye.y) / rd.y);
  float t1 = (cloudShape.y + cloudShape.z - eye.y) / rd.y;
  // Fine steps through the layer; a low, long ray takes longer ones and stops after its budget.
  float dt = max((t1 - t0) / float(${steps}), cloudShape.z / float(${steps}));
  // Each pixel starts its march another sixteenth of a step in, a 4×4 ordered pattern: the dome averages exactly four
  // texels a side (domeShader.ts), so it cancels out. Random starts didn't, and showed as a faint grid of squares.
  ivec2 jp = ivec2(gl_FragCoord.xy) & 3;
  int jx = jp.x ^ jp.y;
  float jitter = (float(((jx & 1) << 3) | ((jp.y & 1) << 2) | (jx & 2) | (jp.y >> 1)) + 0.5) / 16.0;
  float mu = dot(rd, toLight), ph = phase(mu);
  vec3 lit = vec3(0.0);
  float trans = 1.0, firstT = t1, hf;
  for (int i = 0; i < ${steps}; i++) {
    float t = t0 + (float(i) + jitter) * dt;
    if (t > t1) break;
    vec3 p = eye + rd * t;
    float d = cloudDensityAt(p, hf);
    if (d > 0.002) {
      firstT = min(firstT, t);
      float sigma = d * cloudShape.w;
      float od = lightDepth(p) * cloudShape.w;
      float beer = exp(-od) * 0.75 + exp(-od * 0.25) * 0.25;
      float powder = 1.0 - exp(-sigma * 40.0);
      vec3 ambient = mix(skyLow * shadeTint * 0.7, skyTop * 0.95, hf * hf);
      vec3 s = ambient + lightColor * litTint * beer * ph * mix(1.0, powder, 0.6) * 2.8;
      float through = exp(-sigma * dt);
      lit += trans * s * (1.0 - through);
      trans *= through;
      if (trans < 0.03) break;
    }
  }
  gl_FragColor = hazed(lit, 1.0 - trans, firstT, rd);
}`;
}
