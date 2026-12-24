import { hash2, smoothstep } from "./paint/noise.js";
import { landNoise } from "./landNoise.js";
import type { Prop } from "./scenery.js";

/**
 * Where the smooth look's small pictures lie: stone chips gather in a few loose clusters with bare floor between, and
 * a clump of flowers or mushrooms stands a little off its place and its size, so neighbours never line up in a
 * hedge. Looks only, by where each stands (a chunk built again draws the same); nobody walks into any of them.
 */
export const SCATTER = {
  /** Chips: noise cycles a tile (a cluster every few tiles), and the noise where they start and lie thickest. */
  chips: { scale: 0.24, from: 0.62, to: 0.84, small: 0.55, big: 1.45 },
  /** Clumps: moved up to this far north or south, tiles, and their smallest and biggest size. */
  clumps: { shift: 0.42, small: 0.72, big: 1.22 },
} as const;

const own = (p: Prop, salt: number) => hash2(Math.round(p.x * 64), Math.round(p.z * 64), salt);

/** The share of a quarry floor's chips lying at (x, z), 0 (bare) to 1 (a cluster's middle). */
export const chipsAt = (x: number, z: number): number =>
  smoothstep(SCATTER.chips.from, SCATTER.chips.to, landNoise(x * SCATTER.chips.scale + 21.3, z * SCATTER.chips.scale + 5.8));

/** The props as they lie: chips thinned to their clusters, clumps moved and sized; the rest as they were. */
export function scattered(props: readonly Prop[]): Prop[] {
  const out: Prop[] = [];
  for (const p of props) {
    if (p.kind === "chips") {
      const share = chipsAt(p.x, p.z), { small, big } = SCATTER.chips;
      if (own(p, 131) >= share) continue;
      // Bigger pieces lie toward a cluster's middle, small ones strew out round it.
      out.push({ ...p, scale: small + (big - small) * own(p, 132) * (0.35 + 0.65 * share) });
    } else if (p.kind === "flowers" || p.kind === "mushrooms") {
      const { shift, small, big } = SCATTER.clumps, z0 = Math.floor(p.z);
      const z = Math.min(z0 + 0.98, Math.max(z0 + 0.02, p.z + (own(p, 133) - 0.25) * 2 * shift));
      out.push({ ...p, z, scale: small + (big - small) * own(p, 134) });
    } else out.push(p);
  }
  return out;
}
