/** The soft light the core card's sphere throws on its stone (CoreCard.tsx): its realm's colour, stronger as it grows. */
import type { CoreState } from "@infinite-tower/shared";
import { coreLight, rampAt, REALM_LOOKS } from "../../gfx/core/light.js";

export function coreGlow(core: CoreState | null): string {
  if (!core) return "transparent";
  const { realm, brightness } = coreLight(core.steps);
  const [r, g, b] = rampAt(REALM_LOOKS[realm].ramp, 0.75, [0, 0, 0]).map((c) => Math.round(c));
  const alpha = Math.min(0.55, 0.22 + 0.25 * brightness);
  return `radial-gradient(closest-side, rgb(${r} ${g} ${b} / ${alpha.toFixed(2)}), transparent)`;
}
