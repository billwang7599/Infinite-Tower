/**
 * Ambient occlusion's two shaders (high and ultra). `aoPass` (half the screen's size) darkens what other surfaces crowd
 * round, from the camera's depth alone: corners, eaves, under stalls, where walls meet the ground, the foot of a tree.
 * It's the Alchemy / scalable AO estimate (McGuire et al.): points round each pixel in a spiral, each counting by how
 * far it stands above the pixel's surface, a fixed size in metres in the world, so near and far shade alike.
 * `aoComposite` blurs it by depth (never across an edge) and lays it on the scene before shafts, bloom and tone
 * mapping, fading it out into the distance where the air already softens everything.
 */
import { Effect } from "@babylonjs/core/Materials/effect.js";

export const AO_SAMPLES = 10;

Effect.ShadersStore["aoPassFragmentShader"] = `
precision highp float;
varying vec2 vUV;
uniform sampler2D depthSampler;
uniform vec2 depthSize;
uniform vec2 frustum;
// x: radius (m), y: strength, z: bias (m per m of depth), w: how far it reaches (m)
uniform vec4 ao;
vec3 viewAt(vec2 uv, float z) { return vec3((uv * 2.0 - 1.0) * frustum, 1.0) * z; }
// The centre of the depth texel under uv. This half-size pass's pixel centres fall exactly on the full-size depth's
// texel edges, where rounding picks one row or the next by chance: a point placed at uv with the depth of the row
// beside it stands off the ground, which shaded the floor in level stripes. Every point is placed where its depth is.
vec2 texelAt(vec2 uv) { return (floor(clamp(uv, 0.0, 0.9999) * depthSize) + 0.5) / depthSize; }
float depthAt(vec2 centre) { return texelFetch(depthSampler, ivec2(centre * depthSize), 0).r; }
vec3 pointAt(vec2 centre) { return viewAt(centre, depthAt(centre)); }
void main(void) {
  vec2 c = texelAt(vUV);
  float z = depthAt(c);
  if (z <= 0.0 || z > ao.w) { gl_FragColor = vec4(1.0, max(z, 0.0), 0.0, 1.0); return; }
  vec3 p = viewAt(c, z);
  vec2 px = 1.0 / depthSize;
  // The surface's normal from its neighbours, the nearer side each way, so an edge doesn't bend it.
  vec3 r = pointAt(c + vec2(px.x, 0.0)) - p;
  vec3 l = p - pointAt(c - vec2(px.x, 0.0));
  vec3 u = pointAt(c + vec2(0.0, px.y)) - p;
  vec3 d = p - pointAt(c - vec2(0.0, px.y));
  vec3 n = normalize(cross(abs(l.z) < abs(r.z) ? l : r, abs(d.z) < abs(u.z) ? d : u));
  if (dot(n, p) > 0.0) n = -n;
  // The radius on screen, as a share of the frame's height.
  float screenR = ao.x / (z * frustum.y * 2.0);
  float spin = 6.2831853 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  float sum = 0.0;
  for (int i = 0; i < ${AO_SAMPLES}; i++) {
    float t = (float(i) + 0.5) / float(${AO_SAMPLES});
    float a = t * 6.2831853 * 3.0 + spin;
    vec2 uv = texelAt(c + vec2(cos(a), sin(a) * frustum.x / frustum.y) * screenR * t);
    float zs = depthAt(uv);
    if (zs <= 0.0) continue;
    vec3 v = viewAt(uv, zs) - p;
    float vv = dot(v, v);
    float fall = max(0.0, 1.0 - vv / (ao.x * ao.x));
    sum += fall * max(0.0, dot(v, n) - ao.z * z) / (vv + 0.01);
  }
  float occ = max(0.0, 1.0 - 2.0 * ao.y * sum / float(${AO_SAMPLES}));
  gl_FragColor = vec4(occ, z, 0.0, 1.0);
}`;

Effect.ShadersStore["aoCompositeFragmentShader"] = `
precision highp float;
varying vec2 vUV;
uniform sampler2D textureSampler;
uniform sampler2D aoSampler;
uniform vec2 aoTexel;
// x: on (0 or 1), y: fade start (m), z: fade end (m), w: the shade's floor
uniform vec4 look;
void main(void) {
  vec4 color = texture2D(textureSampler, vUV);
  vec2 c = texture2D(aoSampler, vUV).rg;
  if (look.x <= 0.0 || c.g <= 0.0) { gl_FragColor = color; return; }
  // A wide, soft, edge-keeping blur (12 taps on two rings, turned), so the half-size march never reads as smears.
  float sum = c.r, weight = 1.0;
  for (int i = 0; i < 12; i++) {
    float a = float(i) * 0.5235988 + (i < 6 ? 0.0 : 0.2617994);
    float ring = i < 6 ? 1.5 : 3.25;
    vec2 s = texture2D(aoSampler, vUV + vec2(cos(a), sin(a)) * aoTexel * ring).rg;
    float w = s.g > 0.0 ? max(0.0, 1.0 - abs(s.g - c.g) / (0.03 * c.g + 0.04)) : 0.0;
    sum += s.r * w;
    weight += w;
  }
  float occ = sum / weight;
  occ = mix(occ, 1.0, smoothstep(look.y, look.z, c.g));
  occ = max(occ, look.w);
  gl_FragColor = vec4(color.rgb * occ, color.a);
}`;
