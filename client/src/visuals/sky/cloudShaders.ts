/**
 * The clouds' two shaders. The bake marches through the field once for each texel of a round picture of the whole sky
 * (a stereographic one: nothing is stretched, the zenith is no pole, and the horizon gets twice the zenith's texels).
 * It keeps how much light a cloud takes rather than its colour, so the dome colours it by this very frame's sky.
 */
import { COVER_GLSL, DENSITY_GLSL } from "./cloudField.js";

/** The picture's edge lies a little past the horizon, so a filtered read at it never touches the unbaked corners. */
const EDGE = 1.02;

/** Baked: r, sunlight scattered about inside; g, the open sky's light from above; b, sunlight straight through a thin
 * edge (the bright rim toward the sun); a, how much of the sky behind it hides. All × how much of them reaches the eye. */
export function bakeShader(steps: number, lightSteps: number): string {
  return `
precision highp float;
precision highp sampler3D;
varying vec2 vUV;
uniform sampler2D cloudMap;
uniform highp sampler3D cloudPuffs;
uniform vec4 cloudShape;
uniform vec2 cloudDrift;
uniform float cloudChurn;
uniform vec3 eye;
uniform vec3 toLight;
${COVER_GLSL}
${DENSITY_GLSL}
float lightDepth(vec3 p) {
  float od = 0.0, stride = cloudShape.z * 0.035, hf, crease;
  for (int k = 0; k < ${lightSteps}; k++) {
    p += toLight * stride;
    // The nearest puffs shade each other, and further in the heap alone tells.
    od += (k < 2 ? cloudDensityAt(p, hf, crease) : cloudHeapAt(p, hf)) * stride;
    stride *= 1.8;
  }
  return od * cloudShape.w;
}
void main(void) {
  vec2 q = (vUV * 2.0 - 1.0) * ${EDGE.toFixed(3)};
  float r2 = dot(q, q);
  vec3 rd = vec3(2.0 * q.x, 1.0 - r2, 2.0 * q.y) / (1.0 + r2);
  if (rd.y < 0.012) { gl_FragColor = vec4(0.0); return; }
  float t0 = max(0.0, (cloudShape.y - eye.y) / rd.y), t1 = (cloudShape.y + cloudShape.z - eye.y) / rd.y;
  // Long strides through open sky, short ones in a cloud, counted from its face: where a ray meets the cloud is found
  // by halving the last stride, or the strides' own pattern shows on far clouds as a comb.
  float far = (t1 - t0) / float(${steps}) * 1.7, near = far * 0.3;
  // Each texel starts a little further in than its neighbours, or the steps would show as rings.
  float start = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  vec3 got = vec3(0.0);
  float clear = 1.0, hf, crease, t = t0 + start * near;
  int fine = 0;
  for (int i = 0; i < ${steps}; i++) {
    if (t > t1) break;
    vec3 p = eye + rd * t;
    cloudFar = smoothstep(1100.0, 3200.0, t);
    float d = cloudDensityAt(p, hf, crease);
    if (d <= 0.002) { t += fine-- > 0 ? near : far; continue; }
    if (fine <= 0) {
      float outside = max(t0, t - far), inside = t, hfAt, creaseAt;
      for (int k = 0; k < 5; k++) {
        float mid = (outside + inside) * 0.5;
        if (cloudDensityAt(eye + rd * mid, hfAt, creaseAt) > 0.002) inside = mid; else outside = mid;
      }
      t = inside + near * 0.3;
      fine = 4;
      continue;
    }
    fine = 4;
    float through = exp(-d * cloudShape.w * near), od = lightDepth(p);
    // Light bounces about in a cloud, so its deep parts dim far more slowly than one straight beam would.
    float scattered = 0.62 * exp(-od) + 0.26 * exp(-od * 0.3) + 0.12 * exp(-od * 0.08);
    // Less of it gets into the creases between puffs.
    float open = 0.55 + 0.6 * crease;
    got += clear * (1.0 - through) * vec3(min(scattered * open, 1.0), (0.2 + 0.8 * hf) * min(open, 1.0), exp(-od * 1.6) * (1.0 - 0.6 * d));
    clear *= through;
    if (clear < 0.02) { clear = 0.0; break; }
    t += near;
  }
  gl_FragColor = vec4(got, 1.0 - clear);
}`;
}

/** For the dome: the baked picture where the clouds have drifted since (`cloudShift`: two bakes' drift, in cloud heights),
 * one bake eased into the next. */
export const BAKED_CLOUDS_GLSL = `
uniform sampler2D cloudsWere;
uniform sampler2D cloudsAre;
uniform vec4 cloudShift;
uniform vec2 cloudBlend; // toward the newer bake, and how much of the clouds shows at all
uniform vec3 cloudLight;
uniform vec3 cloudShade;
uniform vec3 toCloudLight;
uniform float cloudBaseM;
vec4 bakedToward(sampler2D bake, vec2 over) {
  vec3 to = normalize(vec3(over.x, 1.0, over.y));
  return textureLod(bake, to.xz / (1.0 + to.y) / ${EDGE.toFixed(3)} * 0.5 + 0.5, 0.0);
}
float forward(float c, float g) { return (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * c, 1.5); }
// Premultiplied, and far ones sink into the sky behind them.
vec4 cloudsToward(vec3 d, vec3 behind, vec3 low, vec3 top) {
  if (d.y < 0.012) return vec4(0.0);
  vec2 over = d.xz / d.y;
  vec4 b = mix(bakedToward(cloudsWere, over + cloudShift.xy), bakedToward(cloudsAre, over + cloudShift.zw), cloudBlend.x);
  float mu = dot(d, toCloudLight);
  vec3 lit = cloudLight * (b.r * (0.76 + 0.12 * mu * mu) + b.b * (0.02 + 0.13 * forward(mu, 0.72)));
  lit += low * cloudShade * (b.a - b.g) * 0.5 + mix(low, top, 0.5) * b.g * 0.5;
  float h = 1.0 - exp(-cloudBaseM / d.y * 0.0004);
  return vec4(mix(lit, behind * b.a, h) * mix(1.0, 0.25, h * h), b.a * mix(1.0, 0.25, h * h)) * cloudBlend.y * smoothstep(0.012, 0.11, d.y);
}`;
