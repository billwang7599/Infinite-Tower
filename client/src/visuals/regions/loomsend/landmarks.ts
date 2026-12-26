import type { Landmark } from "../../overworld/solids/landmarks.js";
import { arrowTrunk, bareLoom, emptyPlinth, halfTree, peggedLine, sameBoulders, seat, shutHouse } from "./finds.js";
import { FULL_DRUMS, pillar, pillarHeight, waitingDrums } from "./padWorks.js";
import { COLD_STAIR, coldStair } from "./stair.js";

/** Round the unfinished pad as the sun goes, from its north-west: whole, then less and less, to a base with nothing on
 * it. The eighth was never begun. */
const PILLARS = [
  { x: -4, z: 4, drums: FULL_DRUMS, capped: true }, { x: 3, z: 4, drums: FULL_DRUMS, capped: true }, { x: 7, z: 2, drums: FULL_DRUMS, capped: false },
  { x: 7, z: -3, drums: 3, capped: false }, { x: 3, z: -6, drums: 1, capped: false }, { x: -4, z: -6, drums: 0, capped: false },
] as const;

export const LOOMSEND_LANDMARKS: readonly Landmark[] = [
  { rect: { x: -2, z: -20, w: 4, h: 8 }, heightTiles: COLD_STAIR.steps * COLD_STAIR.rise, shape: coldStair },
  ...PILLARS.map(({ x, z, drums, capped }): Landmark => (
    { rect: { x, z, w: 1, h: 1 }, heightTiles: pillarHeight(drums, capped), shape: () => pillar(drums, capped) })),
  { rect: { x: 9, z: -4, w: 2, h: 2 }, heightTiles: 0.8, shape: waitingDrums },
  { rect: { x: -1, z: 15, w: 2, h: 2 }, heightTiles: 1.42, shape: emptyPlinth },
  { rect: { x: 4, z: 13, w: 3, h: 2 }, heightTiles: 2.72, shape: sameBoulders },
  { rect: { x: 15, z: 13, w: 1, h: 1 }, heightTiles: 2.75, shape: arrowTrunk },
  { rect: { x: -8, z: 6, w: 1, h: 1 }, heightTiles: 3.6, shape: halfTree },
  { rect: { x: 17, z: -11, w: 5, h: 4 }, heightTiles: 4.3, shape: shutHouse },
  { rect: { x: -20, z: -2, w: 3, h: 1 }, heightTiles: 3.4, shape: bareLoom },
  { rect: { x: -22, z: -14, w: 5, h: 1 }, heightTiles: 0.7, shape: peggedLine },
  { rect: { x: 20, z: 2, w: 2, h: 1 }, heightTiles: 0.6, shape: seat },
];
