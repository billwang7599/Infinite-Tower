/**
 * What in a chunk the camera makes room for (modes/overworld/cameraRoom.ts): what's big and built or dug, never the
 * small things you walk round (a column, a statue, a stall, a tree), which open round the walker instead (hole.ts).
 */
import type { Rect } from "@infinite-tower/shared";
import type { Solid } from "../../modes/overworld/cameraRoom.js";
import type { Ledge } from "./scenery.js";

const BIG: ReadonlySet<Ledge["look"]> = new Set(["castle", "house", "quarry"]);

export const makesRoom = (ledge: Ledge): boolean => BIG.has(ledge.look);

/** How far a wall's battlements stand over its top (buildings.ts). */
const BATTLEMENT_TILES = 0.8;
/** How far a house's roof reaches out past its walls, all round (buildings.ts). */
const EAVES_TILES = 0.32;
/** A pitched roof as this many steps: near enough that the camera doesn't rise over a gable that isn't there. */
const ROOF_STEPS = 3;

export function cameraSolids(ledges: readonly Ledge[]): Solid[] {
  return ledges.filter(makesRoom).flatMap((l) => {
    const h = l.house;
    if (!h?.ridge) return [{ rect: l.rect, topY: l.topY + (l.look === "castle" ? BATTLEMENT_TILES : 0) }];
    const { x, z, w, h: deep } = l.rect, roof = { x: x - EAVES_TILES, z: z - EAVES_TILES, w: w + 2 * EAVES_TILES, h: deep + 2 * EAVES_TILES };
    const steps: Solid[] = [{ rect: roof, topY: h.wallY }];
    for (let i = 1; i <= ROOF_STEPS; i++) {
      steps.push({ rect: narrowed(roof, h.ridge, (i - 0.5) / ROOF_STEPS), topY: h.wallY + ((l.topY - h.wallY) * i) / ROOF_STEPS });
    }
    return steps;
  });
}

/** The rect drawn in toward its ridge by `share` of the way there. */
function narrowed({ x, z, w, h }: Rect, ridge: "x" | "z", share: number): Rect {
  return ridge === "x"
    ? { x, w, z: z + (h / 2) * share, h: h * (1 - share) }
    : { z, h, x: x + (w / 2) * share, w: w * (1 - share) };
}
