import { AIR_GLSL } from "../post/airFog.js";
import { SKY_CAP_GLSL } from "./skyCap.js";
import { SKY_GRADIENT_GLSL } from "./skyColor.js";

/**
 * The rich sky dome (medium and up): a gradient by the sun's height, a sun disc and halo, burning sunrise and sunset
 * with an afterglow opposite the sun, and by night a moon with its phase and halo, turning twinkling stars, a faint
 * milky band and now and then a shooting star; the cloud pass laid over it all. Below the horizon it's what
 * the air (post/airFog.ts) makes of ground too far to see, and that thins out just above it, so there's no seam.
 */
export const RICH_DOME_VERTEX = `
precision highp float;
attribute vec3 position;
uniform mat4 world;
uniform mat4 viewProjection;
varying vec3 vDir;
varying vec4 vClip;
void main(void) {
  vDir = position;
  gl_Position = (viewProjection * world * vec4(position, 1.0)).xyww;
  vClip = gl_Position;
}`;

export const RICH_DOME_FRAGMENT = `
precision highp float;
varying vec3 vDir;
varying vec4 vClip;
uniform vec3 horizon;
uniform vec3 zenith;
uniform vec3 toSun;
uniform vec3 glow;
uniform vec3 toMoon;
uniform vec4 bodies; // sun disc, moon disc, night, clouds on
uniform float time;
uniform mat4 starTurn;
uniform vec4 airToSun; // w: 0 without air (low), and the fog's colour alone
uniform vec4 airSunLight; // w: its gain
uniform vec3 airFar;
uniform vec2 airShare; // the sun's glow in it: mixed in, and the shafts' over it (farGround.ts)
uniform sampler2D clouds;
uniform sampler2D cloudMap;

${SKY_GRADIENT_GLSL}
${SKY_CAP_GLSL}
${AIR_GLSL}
float hash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

vec3 starsAt(vec3 d) {
  vec3 s = (starTurn * vec4(d, 0.0)).xyz;
  // The milky band: a soft great circle, mottled, with more stars in it.
  float across = dot(s, normalize(vec3(0.3, 0.2, 1.0)));
  float band = exp(-across * across / 0.03);
  vec2 bandUv = vec2(atan(s.x, s.y) * 0.6, across * 2.0);
  float mottle = texture(cloudMap, bandUv).r * texture(cloudMap, bandUv * 2.3 + 0.4).r;
  vec3 col = vec3(0.55, 0.6, 0.85) * band * (0.04 + 0.12 * mottle);
  vec3 cell = floor(s * 160.0);
  float h = hash(cell);
  float keep = 0.985 - 0.02 * band;
  if (h > keep) {
    vec3 centre = (cell + 0.5 + (vec3(hash(cell + 3.1), hash(cell + 5.7), hash(cell + 9.3)) - 0.5) * 0.6) / 160.0;
    float r = length(s - normalize(centre)) * 160.0;
    float bright = pow((h - keep) / (1.0 - keep), 2.0);
    float twinkle = 0.65 + 0.35 * sin(time * (2.0 + 5.0 * hash(cell + 1.3)) + h * 40.0);
    vec3 tint = mix(vec3(1.0, 0.82, 0.65), vec3(0.75, 0.85, 1.1), hash(cell + 7.7));
    // Under bloom's threshold, like the moon.
    col += tint * (0.3 + 0.65 * bright) * twinkle * (1.0 - smoothstep(0.0, 0.55, r));
  }
  return col;
}

// Every few seconds one may cross: a short streak along a great circle.
vec3 shootingStar(vec3 d) {
  float period = 11.0, k = floor(time / period), t = fract(time / period) * period;
  if (hash(vec3(k, 1.7, 3.3)) < 0.55 || t > 0.9) return vec3(0.0);
  vec3 a = normalize(vec3(hash(vec3(k, 2.0, 0.0)) - 0.5, 0.35 + 0.5 * hash(vec3(k, 0.0, 5.0)), hash(vec3(0.0, k, 9.0)) - 0.5));
  vec3 n = normalize(cross(a, vec3(hash(vec3(k, 4.0, 1.0)) - 0.5, -0.4, hash(vec3(1.0, k, 4.0)) - 0.5)));
  vec3 along = cross(n, a);
  float off = abs(dot(d, n));
  float angle = atan(dot(d, along), dot(d, a));
  float head = t * 0.45, tail = head - 0.12;
  float on = step(tail, angle) * step(angle, head) * (1.0 - smoothstep(0.0, 0.004, off));
  float fade = smoothstep(tail, head, angle) * (1.0 - smoothstep(0.5, 0.9, t)) * smoothstep(0.0, 0.1, t);
  return vec3(1.0, 0.95, 0.85) * on * fade * 2.5;
}

vec3 moonAt(vec3 d, float alpha) {
  float c = dot(d, toMoon);
  vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), toMoon + vec3(0.0001, 0.0, 0.0)));
  vec3 up = cross(toMoon, right);
  float radius = 0.03;
  vec2 q = vec2(dot(d, right), dot(d, up)) / radius;
  float r2 = dot(q, q);
  vec3 col = vec3(0.6, 0.68, 0.9) * (exp(-(1.0 - c) * 220.0) * 0.35 + exp(-(1.0 - c) * 25.0) * 0.08);
  if (r2 < 1.0 && c > 0.0) {
    vec3 n = right * q.x + up * q.y - toMoon * sqrt(1.0 - r2);
    float lit = smoothstep(-0.08, 0.12, dot(n, toSun));
    float maria = texture(cloudMap, q * 0.18 + 0.5).r;
    // Kept under bloom's threshold: a small, very bright disc blooms into a cross. Pale by day.
    vec3 surface = vec3(0.86, 0.88, 0.92) * (0.75 + 0.3 * maria) * mix(0.6, 1.0, bodies.z);
    float edge = (1.0 - smoothstep(0.86, 1.0, r2));
    col = mix(col, surface * (0.06 + lit * 0.94), edge);
  }
  return col * alpha;
}

// The cloud pass averaged over a box four of its texels a side, in nine filtered reads. The march's jitter repeats every
// four texels (cloudShaders.ts), so the box holds every start once wherever it lies and the jitter cancels out: no grid.
vec4 softClouds(vec2 uv) {
  vec2 size = vec2(textureSize(clouds, 0)), at = uv * size - 2.0, first = floor(at), g = at - first;
  // Five texels each way, the outer two shared by weight: 1 - g, 1, 1, 1, g.
  vec2 a = (first + 0.5 + 1.0 / (2.0 - g)) / size, b = (first + 3.0) / size, c = (first + 4.5) / size, w = 2.0 - g;
  vec4 r0 = texture(clouds, a) * w.x + texture(clouds, vec2(b.x, a.y)) * 2.0 + texture(clouds, vec2(c.x, a.y)) * g.x;
  vec4 r1 = texture(clouds, vec2(a.x, b.y)) * w.x + texture(clouds, b) * 2.0 + texture(clouds, vec2(c.x, b.y)) * g.x;
  vec4 r2 = texture(clouds, vec2(a.x, c.y)) * w.x + texture(clouds, vec2(b.x, c.y)) * 2.0 + texture(clouds, c) * g.x;
  return (r0 * w.y + r1 * 2.0 + r2 * g.y) / 16.0;
}

void main(void) {
  vec3 d = normalize(vDir);
  float aboveHorizon = smoothstep(0.0, 0.04, d.y);
  vec3 c = skyGradient(d, horizon, zenith, toSun, glow, bodies.z);
  // Mixed in gamma space as the materials' air is; the dome is drawn linear.
  vec3 airLit = airSun(airSunLight.rgb, dot(d, airToSun.xyz), airSunLight.w);
  vec3 far = pow(airLit * airShare.x + airFar, vec3(2.2)) + airLit * airShare.y;
  c = mix(c, far, airToSun.w * (1.0 - smoothstep(-0.05, 0.14, d.y)));
  float s = max(dot(d, toSun), 0.0);
  // The sun's disc, its rim a touch darker.
  float discR = 1.0 - s;
  float disc = (1.0 - smoothstep(0.00012, 0.00018, discR));
  vec3 sunCol = glow * (6.0 + 5.0 * (1.0 - smoothstep(0.0, 0.00018, discR)));
  // Bright enough to bloom into a small glow, never so bright that bloom whites out a third of a dusk sky.
  sunCol *= min(1.0, 2.2 / max(sunCol.r, max(sunCol.g, sunCol.b)));
  vec3 bodiesCol = sunCol * disc * bodies.x;
  vec3 nightCol = vec3(0.0);
  if (bodies.z > 0.001) {
    nightCol = (starsAt(d) + shootingStar(d)) * bodies.z * smoothstep(0.03, 0.25, d.y);
    // Stars hide behind the moon's disc.
    nightCol *= step(0.0012, 1.0 - dot(d, toMoon));
  }
  bodiesCol += moonAt(d, bodies.y);
  // The sky and its clouds are capped softly (skyCap.ts), the discs go on after.
  vec3 sky = skyCap(c) + (bodiesCol + nightCol) * aboveHorizon;
  if (bodies.w > 0.5) {
    // The last clouds dissolve in the air over the horizon, as the sky does: ending at it, they drew a line across it.
    vec4 cl = softClouds(vClip.xy / vClip.w * 0.5 + 0.5) * smoothstep(0.0, 0.18, d.y);
    // A thick cloud's alpha stays a little under one, so what lies behind it fades by steeper curves than the sky:
    // stars and the milky band are gone once a cloud is half solid, the discs only glow softly through thin cloud.
    float clear = 1.0 - cl.a;
    float starsThrough = clear * (1.0 - smoothstep(0.0, 0.45, cl.a));
    float discsThrough = clear * (1.0 - smoothstep(0.15, 0.7, cl.a));
    vec3 behind = c * clear + cl.rgb;
    sky = skyCap(behind) + (bodiesCol * discsThrough + nightCol * starsThrough) * aboveHorizon;
  }
  gl_FragColor = vec4(sky, 1.0);
}`;
