/**
 * What the frame's post passes share with materials that read the screen (the water's reflections, water/mirror.ts):
 * the camera's depth, last frame's lit scene before tone mapping, and the view-projection it was drawn with. Filled
 * by the atmosphere (atmosphere.ts, sceneCopy.ts) on high and ultra only; empty, a reader falls back to the sky.
 */
import { Matrix } from "@babylonjs/core/Maths/math.vector.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { ThinTexture } from "@babylonjs/core/Materials/Textures/thinTexture.js";
import type { DepthSource } from "./atmosphere.js";

export interface ScreenShare {
  /** Whose frame this is: a material in another scene (an arena opened over the map) reads none of it. */
  scene: Scene | null;
  depthOf: DepthSource | null;
  /** Last frame's lit scene, half size, or null before the first copy. */
  colour: ThinTexture | null;
  /** Last frame's view-projection, to find where a point was in `colour`. */
  readonly lastViewProjection: Matrix;
  /** How far a reflection is marched, m; 0 when off. */
  reachM: number;
}

export const SCREEN: ScreenShare = { scene: null, depthOf: null, colour: null, lastViewProjection: Matrix.Identity(), reachM: 0 };
