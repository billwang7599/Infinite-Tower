import { MirrorTexture } from "@babylonjs/core/Materials/Textures/mirrorTexture.js";
import { Color4 } from "@babylonjs/core/Maths/math.color.js";
import { Plane } from "@babylonjs/core/Maths/math.plane.js";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh.js";
import type { Scene } from "@babylonjs/core/scene.js";

/** Just above the surface, so the water itself and everything under it are clipped out of its own reflection. */
const CLIP_ABOVE = 0.015;

interface Mirror { texture: MirrorTexture; usedThisFrame: boolean; inTargets: boolean }

const mirrors = new WeakMap<Scene, Map<string, Mirror>>();

/**
 * One planar reflection per scene and water level, drawn at `scale` of the screen's size, from what the main camera
 * sees. It's rendered only on frames after one where some water used it, so a view without water pays nothing.
 */
export function waterMirror(
  scene: Scene, levelY: number, scale: number, isWater: (m: AbstractMesh) => boolean,
): Mirror {
  let byLevel = mirrors.get(scene);
  if (!byLevel) mirrors.set(scene, byLevel = new Map());
  const key = `${levelY.toFixed(3)}:${scale}`;
  let mirror = byLevel.get(key);
  if (mirror) return mirror;
  const texture = new MirrorTexture(`water-mirror-${key}`, { ratio: scale }, scene, false);
  texture.mirrorPlane = new Plane(0, -1, 0, levelY + CLIP_ABOVE);
  texture.clearColor = new Color4(0, 0, 0, 0);
  // Null: whatever the main camera has in view this frame, culled already.
  texture.renderList = null;
  // The water is hidden while its own reflection is drawn: it can't read the texture it's drawn into.
  const hidden: AbstractMesh[] = [];
  texture.onBeforeRenderObservable.add(() => {
    const active = scene.getActiveMeshes();
    for (let i = 0; i < active.length; i++) {
      const m = active.data[i]!;
      if (m.isVisible && isWater(m)) {
        m.isVisible = false;
        hidden.push(m);
      }
    }
  });
  texture.onAfterRenderObservable.add(() => {
    for (const m of hidden) m.isVisible = true;
    hidden.length = 0;
  });
  const made: Mirror = { texture, usedThisFrame: false, inTargets: false };
  byLevel.set(key, made);
  scene.onAfterRenderObservable.add(() => {
    const want = made.usedThisFrame;
    made.usedThisFrame = false;
    if (want === made.inTargets) return;
    made.inTargets = want;
    const targets = scene.customRenderTargets, at = targets.indexOf(texture);
    if (want && at < 0) targets.push(texture);
    if (!want && at >= 0) targets.splice(at, 1);
  });
  // Warm: drawn once at load, so the first look at water doesn't hitch on its shaders.
  made.usedThisFrame = true;
  return made;
}
