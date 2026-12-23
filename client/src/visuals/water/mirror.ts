/**
 * The water's reflections of the scene (high and ultra): the mirrored ray is marched a short way across the screen
 * through the camera's depth, and where it meets a tree, a house, a lamp or a person, last frame's lit scene is read
 * where that point was then (post/screenShare.ts). Where it meets nothing on screen it fades to the sky's colour, as
 * before. One shader for every tier, switched by a uniform, so nothing compiles mid-fight.
 */
import type { Scene } from "@babylonjs/core/scene.js";
import type { ThinTexture } from "@babylonjs/core/Materials/Textures/thinTexture.js";
import type { UniformBuffer } from "@babylonjs/core/Materials/uniformBuffer.js";
import { SCREEN } from "../post/screenShare.js";

/** Steps out along the ray, each `grow` × longer than the last, then halvings to find the meeting point. */
const MARCH = { steps: 16, firstM: 0.25, grow: 1.28, halvings: 4, thicknessM: 1.2, strength: 0.9 } as const;

export const MIRROR_UNIFORMS = `uniform mat4 waterViewProjection;
uniform mat4 waterLastViewProjection;
uniform vec4 waterMirrorOn;`;

export const MIRROR_UBO = [
  { name: "waterViewProjection", size: 16, type: "mat4" },
  { name: "waterLastViewProjection", size: 16, type: "mat4" },
  { name: "waterMirrorOn", size: 4, type: "vec4" },
];

export const MIRROR_SAMPLERS = ["waterSceneDepth", "waterSceneColour"];

/** waterMirrorOn: on (0 or 1), reach in m, thickness in m, strength. */
export const MIRROR_FRAGMENT = `
uniform sampler2D waterSceneDepth;
uniform sampler2D waterSceneColour;
vec2 waterScreenAt(vec3 p, mat4 m, out float w) {
  vec4 c = m * vec4(p, 1.0);
  w = c.w;
  return c.xy / max(c.w, 0.0001) * 0.5 + 0.5;
}
bool waterOffScreen(vec2 uv) { return any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0))); }
// The scene's light seen down the mirrored ray, and how much of it to show (0: none met, keep the sky).
vec4 waterMirrorAt(vec3 start, vec3 dir) {
  if (waterMirrorOn.x < 0.5 || dir.y <= 0.0) return vec4(0.0);
  float t = 0.0, last = 0.0, dt = ${MARCH.firstM.toFixed(3)}, w;
  bool met = false;
  for (int i = 0; i < ${MARCH.steps}; i++) {
    last = t;
    t += dt;
    dt *= ${MARCH.grow.toFixed(3)};
    if (t > waterMirrorOn.y) break;
    vec2 uv = waterScreenAt(start + dir * t, waterViewProjection, w);
    if (w <= 0.0 || waterOffScreen(uv)) break;
    float scene = texture2D(waterSceneDepth, uv).r;
    if (scene > 0.0 && w > scene && w - scene < max(waterMirrorOn.z, dt * 1.5)) { met = true; break; }
  }
  if (!met) return vec4(0.0);
  float lo = last, hi = t;
  for (int i = 0; i < ${MARCH.halvings}; i++) {
    float mid = 0.5 * (lo + hi);
    vec2 uv = waterScreenAt(start + dir * mid, waterViewProjection, w);
    float scene = texture2D(waterSceneDepth, uv).r;
    if (scene > 0.0 && w > scene) hi = mid; else lo = mid;
  }
  vec2 then = waterScreenAt(start + dir * hi, waterLastViewProjection, w);
  if (w <= 0.0 || waterOffScreen(then)) return vec4(0.0);
  vec2 edge = smoothstep(vec2(0.0), vec2(0.1), then) * smoothstep(vec2(0.0), vec2(0.1), 1.0 - then);
  float fade = edge.x * edge.y * (1.0 - smoothstep(waterMirrorOn.y * 0.55, waterMirrorOn.y, hi));
  return vec4(texture2D(waterSceneColour, then).rgb, fade * waterMirrorOn.w);
}`;

/** Binds this frame's share, or switches the march off (binding `stand` in place of the screen's textures). */
export function bindMirror(ubo: UniformBuffer, scene: Scene, stand: ThinTexture, tierReachM: number): void {
  const depth = SCREEN.scene === scene ? SCREEN.depthOf?.() ?? null : null;
  const on = depth && SCREEN.colour && tierReachM > 0 && SCREEN.reachM > 0;
  ubo.setTexture("waterSceneDepth", on ? depth : stand);
  ubo.setTexture("waterSceneColour", on ? SCREEN.colour : stand);
  ubo.updateMatrix("waterViewProjection", scene.getTransformMatrix());
  ubo.updateMatrix("waterLastViewProjection", SCREEN.lastViewProjection);
  ubo.updateFloat4("waterMirrorOn", on ? 1 : 0, Math.min(tierReachM, SCREEN.reachM), MARCH.thicknessM, MARCH.strength);
}
