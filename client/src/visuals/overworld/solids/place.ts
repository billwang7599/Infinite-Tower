import { isSolid, seededRandom, tileAt, type TileKind, type WorldMap } from "@infinite-tower/shared";
import type { Prop, PropKind } from "../scenery.js";
import type { Placing } from "./geo.js";
import type { Ways } from "./shapes.js";

/** The props drawn as 3D shapes (anything built or solid); every other prop stays a sprite. */
export const SOLID_KINDS: ReadonlySet<PropKind> = new Set<PropKind>(["statue", "fence", "cart", "crane", "shack", "ruin", "rubble", "dummy"]);

/** `?solids=0` draws them as the old sprites again, to compare looks and frame times. */
const SPRITES_ONLY = typeof location !== "undefined" && new URLSearchParams(location.search).get("solids") === "0";

/** The tile kind each run-joined prop joins to: a fence to fences, a wall to walls. */
const JOINS: Partial<Record<PropKind, TileKind>> = { fence: "fence", shack: "ruinWall", ruin: "ruinWall" };

/** A cart and a heap of rubble are drawn this much bigger than their sprite's `scale`, to stand as wide. */
const SIZE: Partial<Record<PropKind, number>> = { cart: 1 / 0.9, rubble: 1.25 };

export interface SolidSpot {
  kind: PropKind;
  prop: Prop;
  at: Placing;
  /** For a run-joined prop, the ways to its neighbours of the same kind. */
  ways: Ways;
  /** Seeds the shape's own variety (heights, stones), from its tile, so every player sees the same. */
  seed: number;
}

const STEPS: readonly (readonly [number, number])[] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const kindAt = (map: WorldMap, x: number, z: number) => tileAt(map, x + 0.5, z + 0.5);
const seedOf = (x: number, z: number) => 11 + x * 7919 + z * 104729;

/**
 * The props drawn as 3D shapes, placed, and the rest. Everything comes from the shared map and each prop's tile, never
 * from chance or the order props come in, so a chunk built again (or on another player's screen) draws the same.
 */
export function solidSpots(map: WorldMap, props: readonly Prop[]): { solids: SolidSpot[]; rest: Prop[] } {
  const solids: SolidSpot[] = [], rest: Prop[] = [];
  for (const prop of props) {
    if (SPRITES_ONLY || !SOLID_KINDS.has(prop.kind)) {
      rest.push(prop);
      continue;
    }
    const tx = Math.floor(prop.x), tz = Math.floor(prop.z), seed = seedOf(tx, tz), rand = seededRandom(seed + 1);
    const joins = JOINS[prop.kind];
    const ways = joins ? STEPS.filter(([dx, dz]) => kindAt(map, tx + dx, tz + dz) === joins) : [];
    // A joined run's tiles meet in their middles, so each stands at its tile's middle, at one size.
    const at: Placing = joins
      ? { x: tx + 0.5, y: prop.y, z: tz + 0.5, yaw: 0, scale: 1 }
      : { x: prop.x, y: prop.y, z: prop.z, yaw: yawOf(map, prop.kind, tx, tz, rand), scale: prop.scale * (SIZE[prop.kind] ?? 1) };
    solids.push({ kind: prop.kind, prop, at, ways, seed });
  }
  return { solids, rest };
}

/** Radians about the up axis that turn a shape's +x (a cart's length, a crane's jib) to (dx, dz). */
const yawTo = (dx: number, dz: number) => Math.atan2(-dz, dx);

function yawOf(map: WorldMap, kind: PropKind, tx: number, tz: number, rand: () => number): number {
  if (kind === "statue") return 0;
  // A dummy faces the yard's way in, a little askew as it was set down.
  if (kind === "dummy") return (rand() - 0.5) * 0.7;
  if (kind === "cart") {
    // Along its rails where it stands on a line of them, else either way, as its tile says.
    const flip = rand() < 0.5 ? Math.PI : 0;
    const railX = [1, -1].some((d) => kindAt(map, tx + d, tz) === "path");
    const railZ = [1, -1].some((d) => kindAt(map, tx, tz + d) === "path");
    if (railZ && !railX) return yawTo(0, 1) + flip;
    if (railX && !railZ) return yawTo(1, 0) + flip;
    return (rand() < 0.5 ? yawTo(1, 0) : yawTo(0, 1)) + flip;
  }
  if (kind === "crane") {
    // Its jib swings out over the most open ground (the first, on a tie), not into the quarry's wall.
    let best = STEPS[0]!, open = -1;
    for (const step of STEPS) {
      let n = 0;
      for (let d = 1; d <= 3; d++) if (!isSolid(map, tx + step[0] * d + 0.5, tz + step[1] * d + 0.5)) n++;
      if (n > open) { open = n; best = step; }
    }
    return yawTo(best[0], best[1]);
  }
  return rand() * Math.PI * 2;
}
