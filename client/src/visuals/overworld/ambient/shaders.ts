/**
 * The ambient effects' shaders, written for this game: every mote is moved on the GPU from its seed and the time, so
 * nothing is allocated or uploaded per frame. Three ways a batch moves (`mode`): emitted from a spot and rising
 * (embers, smoke), wrapped round the camera (air life), flat on the ground (light pools) or still, facing the camera
 * (a lantern's halo); or a burst, once, from the time in its origin's w (footstep dust).
 */
import { WIND, WIND_GLSL } from "../wind.js";

const f = (x: number) => x.toFixed(4);

export const MOTE_VERTEX = `
precision highp float;
attribute vec3 position;
attribute vec4 origin;
attribute vec4 seed;
uniform mat4 viewProjection;
uniform vec3 camRight, camUp, camPos, focus, box;
uniform float time, life, rise, spread, windAmt, wobble, blink, spin, flicker, mode, alpha, yFrom, lie;
uniform vec2 size, fade;
varying vec2 vUV;
varying float vAlpha, vAge, vSeed;
${WIND_GLSL}
void main(void) {
  vec2 corner = position.xy * 2.0;
  vec2 windDir = vec2(${f(WIND.dirX)}, ${f(WIND.dirZ)});
  float age = 0.0, a = alpha * origin.w;
  vec3 p;
  if (mode < 0.5 || mode > 3.5) {
    if (mode > 3.5) {
      age = (time - origin.w) / life - seed.w * 0.25;
      a = alpha * step(0.0, age) * step(age, 1.0);
      age = clamp(age, 0.0, 1.0);
    } else age = fract(time / life + seed.w);
    float t = age * life;
    p = origin.xyz + vec3(seed.x - 0.5, 0.0, seed.y - 0.5) * 2.0 * spread;
    vec2 w = windAt(p.xz, time);
    p.y += rise * t;
    p.xz += windDir * windAmt * t * age * (0.5 + w.x);
    p.x += sin(time * 1.9 + seed.z * 6.283) * wobble * age;
    p.z += cos(time * 1.4 + seed.x * 6.283) * wobble * age;
    a *= smoothstep(0.0, 0.12, age) * (1.0 - smoothstep(0.55, 1.0, age));
  } else if (mode < 1.5) {
    age = seed.z;
    vec2 drift = windDir * windAmt * time
      + vec2(sin(time * 0.37 + seed.z * 40.0), cos(time * 0.29 + seed.z * 31.0)) * wobble;
    vec2 rel = mod(seed.xy * box.xz + drift - focus.xz + box.xz * 0.5, box.xz) - box.xz * 0.5;
    float h = mod(seed.w * box.y + time * rise, box.y);
    p = vec3(focus.x + rel.x, focus.y + yFrom + h, focus.z + rel.y);
    p.y += sin(time * 0.8 + seed.z * 20.0) * wobble * 0.25;
    if (abs(rise) > 0.0) a *= smoothstep(0.0, 0.12 * box.y, h) * (1.0 - smoothstep(0.85 * box.y, box.y, h));
    a *= 1.0 - smoothstep(0.3, 0.5, length(rel / box.xz));
  } else {
    p = origin.xyz;
    a *= 1.0 + flicker * (0.6 * sin(time * 7.3 + seed.x * 6.283) + 0.4 * sin(time * 13.1 + seed.y * 6.283));
  }
  if (blink > 0.0) a *= 0.1 + 0.9 * pow(max(0.0, sin(time * blink + seed.z * 50.0)), 2.0);
  float s = mix(size.x, size.y, age) * (0.75 + 0.5 * fract(seed.z * 13.7));
  if (spin > 0.0) corner.x *= cos(time * spin + seed.x * 30.0);
  a *= 1.0 - smoothstep(fade.x, fade.y, distance(p, camPos));
  vec3 wp = mode > 1.5 && mode < 2.5 || lie > 0.5
    ? p + vec3(corner.x, 0.0, corner.y) * (lie > 0.5 ? s : size.x) * 0.5
    : p + (camRight * corner.x + camUp * corner.y) * s * 0.5;
  vUV = position.xy * 2.0;
  vAlpha = a;
  vAge = age;
  vSeed = fract(seed.z * 7.31);
  gl_Position = a > 0.002 ? viewProjection * vec4(wp, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
}`;

/** `shape`: 0 a soft glow, 1 a spark (hard core, faint halo), 2 a leaf or flake, 3 a puff of smoke or mist, 4 a pool of
 * light on the ground (a long soft falloff that reaches nothing at its edge). */
export const MOTE_FRAGMENT = `
precision highp float;
uniform vec3 colorA, colorB;
uniform float shape, addMode, bySeed;
varying vec2 vUV;
varying float vAlpha, vAge, vSeed;
void main(void) {
  float d = length(vUV), m;
  if (shape < 0.5) { m = 1.0 - smoothstep(0.0, 1.0, d); m *= m; }
  else if (shape < 1.5) m = step(d, 0.32) + 0.35 * pow(max(0.0, 1.0 - d), 3.0);
  else if (shape < 2.5) m = step(length(vUV * vec2(1.0, 2.0)), 0.95);
  else if (shape < 3.5) m = smoothstep(1.0, 0.2, d) * (0.8 + 0.2 * sin(vUV.x * 4.0 + vUV.y * 3.0 + vSeed * 9.0));
  else m = (exp(-3.2 * d * d) - 0.0408) / 0.9592 * (1.0 - smoothstep(0.75, 1.0, d));
  float a = clamp(m * vAlpha, 0.0, 1.0);
  if (a < 0.004) discard;
  vec3 c = mix(colorA, colorB, mix(vAge, vSeed, bySeed));
  gl_FragColor = vec4(c * a, addMode > 0.5 ? 0.0 : a);
}`;

/** A campfire's flame: a cel-banded tongue, warm core to orange-red edge, licked by scrolling noise. */
export const FLAME_VERTEX = `
precision highp float;
attribute vec3 position;
attribute vec4 origin;
attribute vec4 seed;
uniform mat4 viewProjection;
uniform vec3 camRight, flameUp, camPos;
uniform vec2 size, fade;
uniform float time, toCamera;
varying vec2 vUV;
varying float vSeed, vAlpha, vLean;
${WIND_GLSL}
void main(void) {
  vec2 uv = position.xy + vec2(0.0, 0.5);
  vec3 wp = origin.xyz + camRight * position.x * size.x * origin.w + flameUp * uv.y * size.y * origin.w;
  wp += normalize(camPos - origin.xyz) * toCamera;
  vUV = uv;
  vSeed = seed.x;
  vLean = (windAt(origin.xz, time).x - 0.4) * 0.35 * dot(camRight.xz, vec2(${f(WIND.dirX)}, ${f(WIND.dirZ)}));
  vAlpha = 1.0 - smoothstep(fade.x, fade.y, distance(origin.xyz, camPos));
  gl_Position = viewProjection * vec4(wp, 1.0);
}`;

export const FLAME_FRAGMENT = `
precision highp float;
uniform float time;
uniform vec3 core, mid, edge;
uniform vec2 pixels;
varying vec2 vUV;
varying float vSeed, vAlpha, vLean;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), u = fract(p);
  u = u * u * (3.0 - 2.0 * u);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
void main(void) {
  vec2 uv = (floor(vUV * pixels) + 0.5) / pixels;
  float y = uv.y, x = uv.x - vLean * y * y;
  vec2 q = vec2(x * 3.0 + vSeed * 17.0, y * 2.4 - time * 2.6);
  float n = 0.65 * noise(q) + 0.35 * noise(q * 2.1 + 5.0);
  float width = 0.46 * pow(max(0.0, 1.0 - y), 0.75) * (0.8 + 0.2 * sin(time * 9.0 + vSeed * 6.0));
  float heat = (width - abs(x)) / 0.46 + (n - 0.5) * (0.35 + 0.6 * y) - y * 0.25;
  heat *= smoothstep(0.0, 0.08, y);
  if (heat < 0.06) discard;
  vec3 c = heat > 0.55 ? core : heat > 0.28 ? mid : edge;
  float a = (heat > 0.28 ? 1.0 : 0.8) * vAlpha;
  gl_FragColor = vec4(c * a, a);
}`;
