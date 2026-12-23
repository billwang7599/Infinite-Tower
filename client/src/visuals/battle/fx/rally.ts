/** A rally's heat: parries close together chain, each heating it a step, so its sound and look build (contact.ts, impact.ts). */
import { FIXED_DT } from "@infinite-tower/shared";
import type { ArenaScene } from "../scene.js";

/** Parries this close together are one rally; each one after the first heats it, up to the most. */
export const RALLY_GAP_S = 1.6;
export const RALLY_MOST_HEAT = 5;
export interface Rally { heat: number; step: number }

export function nextRally(prev: Rally | null, step: number): Rally {
  const chained = prev !== null && (step - prev.step) * FIXED_DT <= RALLY_GAP_S;
  return { heat: chained ? Math.min(RALLY_MOST_HEAT, prev.heat + 1) : 0, step };
}

const rallies = new WeakMap<ArenaScene, Rally>();
/** A parry's place in a rally (parries close together), by the drawing's clock: 0 for the first, up to the most. */
export function rallyHeat(scene: ArenaScene, nowMs = performance.now()): number {
  const rally = nextRally(rallies.get(scene) ?? null, Math.round(nowMs / 1000 / FIXED_DT));
  rallies.set(scene, rally);
  return rally.heat;
}
