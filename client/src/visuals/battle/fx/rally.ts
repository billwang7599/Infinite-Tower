/** A parry's place in a rally, by the drawing's clock (the rule: fight/rally.ts). */
import { FIXED_DT } from "@infinite-tower/shared";
import { nextRally, type Rally } from "../../../fight/rally.js";
import type { ArenaScene } from "../scene.js";

const rallies = new WeakMap<ArenaScene, Rally>();
/** A parry's place in a rally (parries close together), by the drawing's clock: 0 for the first, up to the most. */
export function rallyHeat(scene: ArenaScene, nowMs = performance.now()): number {
  const rally = nextRally(rallies.get(scene) ?? null, Math.round(nowMs / 1000 / FIXED_DT));
  rallies.set(scene, rally);
  return rally.heat;
}
