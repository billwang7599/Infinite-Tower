import { SOLID_CELL as C } from "../../overworld/solids/atlas.js";
import { cone, drum, Geo } from "../../overworld/solids/geo.js";
import { block } from "./shapes.js";

const DRUM = { high: 0.62, r: 0.36, gap: 0.035 }, BASE = 0.3;
export const FULL_DRUMS = 5;

export const pillarHeight = (drums: number, capped = false): number => BASE + drums * DRUM.high + (capped ? 0.32 : 0);

/** A pillar as far as it got: its base, `drums` round stones, and a cap once it was whole. */
export function pillar(drums: number, capped = false): Geo {
  const g = new Geo();
  block(g, 0, 0, 1, 1, 0, BASE * 0.6, C.footing);
  block(g, 0, 0, 0.84, 0.84, BASE * 0.6, BASE, C.cutPlain);
  for (let i = 0; i < drums; i++) {
    const y = BASE + i * DRUM.high;
    cone(g, 0, 0, 10, DRUM.r - 0.05, y, DRUM.r - 0.05, y + DRUM.gap, C.footing);
    cone(g, 0, 0, 10, DRUM.r, y + DRUM.gap, DRUM.r, y + DRUM.high, C.cutPlain);
  }
  const top = BASE + drums * DRUM.high;
  if (drums > 0) g.disc(0, 0, 14, DRUM.r, top, C.cutPlain);
  if (capped) {
    block(g, 0, 0, 0.8, 0.8, top, top + 0.12, C.cutPlain, C.cutPlain, C.footing);
    block(g, 0, 0, 1, 1, top + 0.12, top + 0.32, C.cutPlain, C.cutPlain, C.footing);
  }
  return g;
}

/** The next stones, cut, lined up and never lifted; one lies over, wedged. */
export function waitingDrums(): Geo {
  const g = new Geo();
  for (const [x, z] of [[-0.5, 0.5], [0.5, 0.5], [-0.5, -0.5]] as const) {
    cone(g, x, z, 10, DRUM.r, 0, DRUM.r, DRUM.high, C.cutPlain);
    g.disc(x, z, 14, DRUM.r, DRUM.high, C.cutPlain);
  }
  drum(g, [0.5, DRUM.r, -0.5], [0, 0, 1], DRUM.r, DRUM.high / 2, 14, C.cutPlain, C.cutPlain);
  for (const x of [0.12, 0.88]) block(g, x, -0.5, 0.14, 0.5, 0, 0.12, C.woodDark);
  return g;
}
