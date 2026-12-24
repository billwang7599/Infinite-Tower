/**
 * A stone floor keeps a stone's colour at every hour. Its paint is a warm grey (more red than blue) and the evening's
 * and night's light a cool one (more blue than red), so together red and blue come out level with green the least of the
 * three: the ruins' and the quarry's floors drew mauve at dusk and violet at midnight. The light on such a floor is
 * turned by a few hundredths, only as far as that takes, so in daylight it's left as it is.
 */
import type { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight.js";
import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import type { ShadowLight } from "@babylonjs/core/Lights/shadowLight.js";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import { withLeastShare } from "../sky/lights.js";
import type { FloorColor } from "./floors.js";
import type { Rgb } from "./paint.js";

/** How far a stone's green may fall below the mean of its red and blue, as a share of their gap: a hue near 215 when
 * it's cool, near 25 when it's warm, never the violet and pink between. */
export const STONE_VIOLET_SHARE = 0.1;
/** A stone drawn cool keeps its red at least this share of its blue: moonlit grey, not blue. The tone mapper and the
 * night's grade strengthen what's left. */
export const STONE_LEAST_SHARE = 0.94;

const luminance = (c: Color3) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;

/** × `light` (all of it on open flat ground) for a floor painted `paint` to be drawn as stone, as bright as before. */
export function stoneTint(paint: Color3, light: Color3): Color3 {
  // A material's light is held to 1 per channel before its paint.
  const was = light.clampToRef(0, 1, new Color3()).multiplyInPlace(paint);
  if (Math.min(was.r, was.g, was.b) <= 0) return new Color3(1, 1, 1);
  const c = (was.b > was.r ? withLeastShare(was, STONE_LEAST_SHARE) : was).clone();
  c.g = Math.max(c.g, (c.r + c.b) / 2 - STONE_VIOLET_SHARE * Math.abs(c.b - c.r));
  c.scaleInPlace(luminance(was) / luminance(c));
  return new Color3(c.r / was.r, c.g / was.g, c.b / was.b);
}

const MEAN_STEP_M = 0.7;
/** The open floor's mean colour, in from the rim's moss and earth. */
export function meanColor(floor: FloorColor, radius: number): Color3 {
  const sum: Rgb = [0, 0, 0], reach = radius * 0.6;
  let n = 0;
  for (let x = -reach; x <= reach; x += MEAN_STEP_M) for (let z = -reach; z <= reach; z += MEAN_STEP_M) {
    const c = floor(x, z);
    for (let i = 0; i < 3; i++) sum[i]! += c[i]!;
    n++;
  }
  return new Color3(sum[0] / n, sum[1] / n, sum[2] / n);
}

/** Keeps `materials`, floors painted `paint`, stone-coloured under the sky's lights until `root` goes. */
export function keepStone(root: TransformNode, materials: readonly StandardMaterial[], paint: Color3): void {
  const scene = root.getScene(), light = new Color3();
  const seen = scene.onBeforeRenderObservable.add(() => {
    const sky = scene.getLightByName("sky-light") as HemisphericLight | null;
    if (!sky) return;
    sky.diffuse.scaleToRef(sky.intensity, light);
    for (const name of ["sky-body", "sky-fill"]) {
      const l = scene.getLightByName(name) as ShadowLight | null, d = l?.direction;
      if (l && d) l.diffuse.scaleAndAddToRef(l.intensity * Math.max(0, -d.y / Math.max(d.length(), 1e-6)), light);
    }
    const tint = stoneTint(paint, light);
    for (const m of materials) m.diffuseColor.copyFrom(tint);
  });
  root.onDisposeObservable.addOnce(() => scene.onBeforeRenderObservable.remove(seen));
}
