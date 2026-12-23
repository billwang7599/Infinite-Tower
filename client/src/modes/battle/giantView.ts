/**
 * Locked on a giant, the view stands further back and looks up at it, so its raised fist and its rear-up read from
 * below; it eases in and out with the rest of the framing (camera.ts). Normal foes and first person are left as they are.
 */
import { Fighter, type Entity, type World } from "@infinite-tower/shared";
import type { CameraTuning } from "./camera.js";

/** Taller than this (m), a foe is a giant to the camera. */
export const GIANT_HEIGHT_M = 3;
const DEG = Math.PI / 180;
/** Added to the view's own: further back, the look raised up its body, tilted up, a little wider. */
export const GIANT_VIEW = { backM: 2.5, lookUpM: 1.6, pitchRad: -4 * DEG, fovRad: 62 * DEG, lookShare: 0.5, lookMaxM: 4 };

export function giantFraming(view: CameraTuning, world: World, lock: Entity | null): CameraTuning {
  const height = lock === null ? 0 : world.get(lock, Fighter)?.heightM ?? 0;
  if (height <= GIANT_HEIGHT_M || view.distanceM < 1) return view;
  const g = GIANT_VIEW;
  return {
    ...view, distanceM: view.distanceM + g.backM, lookHeightM: view.lookHeightM + g.lookUpM,
    lockPitchRad: Math.min(view.lockPitchRad, g.pitchRad), fovRad: Math.max(view.fovRad, g.fovRad),
    lockLookShare: Math.max(view.lockLookShare, g.lookShare), lockLookMaxM: Math.max(view.lockLookMaxM, g.lookMaxM),
  };
}
