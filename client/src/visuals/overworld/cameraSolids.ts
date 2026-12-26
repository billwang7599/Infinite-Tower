/**
 * What in a chunk the camera makes room for (modes/overworld/cameraRoom.ts): what's big and built or dug, never the
 * small things you walk round (a column, a statue, a stall, a tree), which open round the walker instead (hole.ts).
 */
import type { Rect } from "@infinite-tower/shared";
import type { Solid } from "../../modes/overworld/cameraRoom.js";
import type { Ledge } from "./scenery.js";

const BIG: ReadonlySet<Ledge["look"]> = new Set(["castle", "gate", "house", "quarry"]);

export const makesRoom = (ledge: Ledge): boolean => BIG.has(ledge.look);

/** How far a wall's battlements stand over its top (buildings.ts). */
const BATTLEMENT_TILES = 0.8;
/** How far a gate's arch stands out before its passage (buildings.ts). */
const ARCH_TILES = 0.35;
/** How far a house's roof reaches out past its walls, all round (buildings.ts). */
const EAVES_TILES = 0.32;
/** A pitched roof as this many steps: near enough that the camera doesn't rise over a gable that isn't there. */
const ROOF_STEPS = 3;

export function cameraSolids(ledges: readonly Ledge[]): Solid[] {
  return ledges.filter(makesRoom).flatMap((l) => {
    const h = l.house;
    if (l.look === "gate") return [{ rect: archOf(l), topY: l.topY + BATTLEMENT_TILES, bottomY: archUnderY(l.topY) }];
    if (!h?.ridge) return [{ rect: l.rect, topY: l.topY + (l.look === "castle" ? BATTLEMENT_TILES : 0) }];
    const roof = grown(l.rect, EAVES_TILES);
    const steps: Solid[] = [{ rect: roof, topY: h.wallY }];
    for (let i = 1; i <= ROOF_STEPS; i++) {
      const topY = h.wallY + ((l.topY - h.wallY) * i) / ROOF_STEPS;
      steps.push({ rect: narrowed(roof, h.ridge, (i - 0.5) / ROOF_STEPS), topY });
    }
    return steps;
  });
}

/** How high a gate's arch is over the way at its lowest (buildings.ts), for a gate `topY` high. */
export function archUnderY(topY: number): number {
  const archY = Math.max(2.4, topY - 1.9);
  return archY - Math.min(1.4, archY * 0.4);
}

/** The ground a gate's arch stands over: a little more than its passage. */
export const archOf = (gate: Ledge): Rect => grown(gate.rect, ARCH_TILES);

const grown = ({ x, z, w, h }: Rect, by: number): Rect => ({ x: x - by, z: z - by, w: w + 2 * by, h: h + 2 * by });

/** The rect drawn in toward its ridge by `share` of the way there. */
function narrowed({ x, z, w, h }: Rect, ridge: "x" | "z", share: number): Rect {
  return ridge === "x"
    ? { x, w, z: z + (h / 2) * share, h: h * (1 - share) }
    : { z, h, x: x + (w / 2) * share, w: w * (1 - share) };
}
