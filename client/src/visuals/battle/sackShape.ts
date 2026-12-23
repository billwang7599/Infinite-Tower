/**
 * The fight's loot sack as rings of points, bottom to top (for ringSurface): a cloth sack slumped on the floor, wider
 * at the bottom, lumpy with what's in it, gathered into folds at a tied neck and flaring at the mouth. Low-poly on
 * purpose, so the cel shading breaks it into a few flat facets like the fighters.
 */
export const SACK_SIDES = 14;
/** Its top edge, under knee height. */
export const SACK_TOP_M = 0.47;
/** The tie's height, at the narrowest of the neck. */
export const SACK_NECK_M = 0.37;

/** Height and radius, bottom to top: settled and spreading at the floor, slumping in to the neck, a frilled mouth. */
const PROFILE: readonly (readonly [number, number])[] = [
  [0, 0.2], [0.035, 0.255], [0.1, 0.27], [0.18, 0.24], [0.26, 0.17], [0.32, 0.1], [SACK_NECK_M, 0.05],
  [0.405, 0.06], [0.44, 0.08], [SACK_TOP_M, 0.088],
];

/** How strongly the cloth is gathered into folds: most at the neck, none in the full belly. */
const gather = (y: number) => Math.max(0, 1 - Math.abs(y - SACK_NECK_M) / 0.16);
/** The lumps of what's inside: strongest in the belly, gone at the floor and the neck. */
const lumpy = (y: number) => Math.max(0, Math.sin((Math.PI * y) / 0.34)) * (y < 0.34 ? 1 : 0);

export function sackRings(): number[][] {
  return PROFILE.map(([y, r]) => {
    // It slumps to one side as it settles: the higher, the further it leans.
    const lean = 0.05 * (y / SACK_TOP_M) ** 1.5, ring: number[] = [];
    for (let k = 0; k < SACK_SIDES; k++) {
      const a = (2 * Math.PI * k) / SACK_SIDES;
      const fold = 0.22 * gather(y) * Math.cos(7 * a);
      const lump = lumpy(y) * (0.08 * Math.sin(2 * a + 0.7) + 0.05 * Math.sin(3 * a + 2.1));
      const rr = r * (1 + fold + lump);
      ring.push(lean + rr * Math.sin(a), y, rr * 0.88 * Math.cos(a));
    }
    return ring;
  });
}
