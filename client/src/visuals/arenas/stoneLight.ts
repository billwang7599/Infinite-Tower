/**
 * An arena's stone keeps a stone's colour at every hour. Its paint is a warm grey (more red than blue) and the
 * evening's and night's light, and every shadow's, a cool one (more blue than red), so together red and blue come out
 * level with green the least of the three: the ruins' and the quarry's floors drew mauve at dusk and violet at
 * midnight, their shadows purple under a low sun, and the quarry's walls pink. The light on them is turned by a few
 * hundredths, only as far as that takes; what the sun lights past a material's clamp is drawn as it was.
 */
import type { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight.js";
import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import type { ShadowLight } from "@babylonjs/core/Lights/shadowLight.js";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import { dayFractionAt, sunHeightAt } from "../sky/daylight.js";
import { withLeastShare } from "../sky/lights.js";
import type { FloorColor } from "./floors.js";
import type { Rgb } from "./paint.js";

/**
 * Stone in the open. `violet`: how far its green may fall below the mean of its red and blue, as a share of their gap: a
 * hue near 215 when it's cool, near 25 when it's warm, never the violet and pink between. `least`: drawn cool, its red is
 * at least this share of its blue: moonlit grey, not blue. The tone mapper and the night's grade strengthen what's left.
 */
export const OPEN = { violet: 0.1, least: 0.94 };
/** The same two in shade, which may be bluer: slate. */
export const SHADE = { violet: 0.13, least: 0.78 };

const luminance = (c: Color3) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;

/** × `light` for stone painted `paint` to be drawn as stone, as bright as before. */
export function stoneTint(paint: Color3, light: Color3, { violet, least } = OPEN): Color3 {
  // A material's light is held to 1 per channel before its paint.
  const was = light.clampToRef(0, 1, new Color3()).multiplyInPlace(paint);
  if (Math.min(was.r, was.g, was.b) <= 0) return new Color3(1, 1, 1);
  const c = (was.b > was.r ? withLeastShare(was, least) : was).clone();
  c.g = Math.max(c.g, (c.r + c.b) / 2 - violet * Math.abs(c.b - c.r));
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

/** After dark, all the light on an open floor is held to about midnight's: the evening's sky light is lifted for a floor
 * lost in the low moon's long shadows (sky/lights.ts), which drew its open patches near as bright as day. */
export const NIGHT_FLOOR_LIGHT = 0.86;

/** × the light on a floor painted `paint`: `sky` falls in shade too, `body` (the sun or moon, by its height) only where
 * it's open. `night`: how far into the night it is, 0 to 1. */
export function floorTint(paint: Color3, sky: Color3, body: Color3, night: number): Color3 {
  const all = sky.add(body), held = 1 + (Math.min(1, NIGHT_FLOOR_LIGHT / Math.max(luminance(all), 1e-6)) - 1) * night;
  // The shade first, then what's lit with the shade's turn on it: a floor in the sun is past the clamp and keeps its own.
  const shade = stoneTint(paint, sky.scale(held), SHADE).scaleInPlace(held);
  return stoneTint(paint, all.multiply(shade)).multiplyInPlace(shade);
}

/** × the light on the walls and blocks: judged in shade, half the sky's light and half the ground's. */
export const wallTint = (paint: Color3, sky: Color3, ground: Color3): Color3 =>
  stoneTint(paint, Color3.Lerp(ground, sky, 0.5), SHADE);

/** `wallAtNight`: × the walls' light once it's dark, cooler than the brown foes fought in front of them. */
export interface Stone {
  floors: readonly StandardMaterial[]; floor: Color3; walls: StandardMaterial; wall: Color3; wallAtNight?: Color3;
}

/** Keeps `stone` stone-coloured under the sky's lights until `root` goes. */
export function keepStone(root: TransformNode, { floors, floor, walls, wall, wallAtNight = Color3.White() }: Stone): void {
  const scene = root.getScene(), sky = new Color3(), ground = new Color3(), body = new Color3();
  const onFlat = (l: ShadowLight) => l.intensity * Math.max(0, -l.direction.y / Math.max(l.direction.length(), 1e-6));
  const seen = scene.onBeforeRenderObservable.add(() => {
    const [hemi, direct, fill] = ["sky-light", "sky-body", "sky-fill"].map((n) => scene.getLightByName(n)) as
      [HemisphericLight | null, ShadowLight | null, ShadowLight | null];
    if (!hemi || !direct || !fill) return;
    hemi.diffuse.scaleToRef(hemi.intensity + onFlat(fill), sky);
    hemi.groundColor.scaleToRef(hemi.intensity, ground);
    direct.diffuse.scaleToRef(onFlat(direct), body);
    const { night } = sunHeightAt(dayFractionAt(Date.now())), tint = floorTint(floor, sky, body, night);
    for (const m of floors) m.diffuseColor.copyFrom(tint);
    walls.diffuseColor.copyFrom(wallTint(wall, sky, ground)).multiplyInPlace(Color3.Lerp(Color3.White(), wallAtNight, night));
  });
  root.onDisposeObservable.addOnce(() => {
    scene.onBeforeRenderObservable.remove(seen);
    // The next arena's too.
    walls.diffuseColor.set(1, 1, 1);
  });
}
