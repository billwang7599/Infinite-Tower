import { seededRandom, wrapAngle } from "@infinite-tower/shared";
import type { ModelName } from "../../models/catalog.js";
import type { TreeName } from "../../trees/treeCatalog.js";
import { clearSpots, pickVariant } from "../../models/place.js";
import type { Placed } from "../models.js";

/** The treadwheel crane, the quarry's landmark, at the shelf below the cut steps, ahead and right of the start. */
export const CRANE_RAD = 0.6;
export const CART_RAD = 3.4;
/** The lanterns' (and their lights') angles round the edge. */
export const LANTERNS_RAD = [CRANE_RAD - 0.35, CART_RAD + 0.4, 1.9, 5.1];
/** The cut steps, as the Blender model has them for an arena of this radius; scaled to the arena's. */
export const TERRACE = { modelRadius: 16, fromM: 4, stepM: 2.6, riseM: 1.9, steps: 6, segments: 12 };
export const LANTERN_M = 1.2;

const at = (a: number, r: number) => ({ x: Math.sin(a) * r, z: Math.cos(a) * r });
const SHELF = { "arena-quarry-stack-a": 3, "arena-quarry-stack-b": 3, "arena-quarry-barrels": 1, "arena-rock-a": 2,
  "arena-shrub-b": 2 };
const LEDGE = { "arena-shrub-b": 3, "arena-rock-c": 2, "arena-quarry-stack-a": 1 };
const RIM = { "tree-pine-a": 2, "tree-pine-b": 2, "tree-pine-c": 2, "tree-dead-a": 1 };

/** A spot's terrace: the ledge height it stands on, if it's on the steps. */
export function ledgeY(radius: number, r: number): number {
  const scale = radius / TERRACE.modelRadius, from = (TERRACE.modelRadius + TERRACE.fromM) * scale;
  if (r < from) return 0;
  const step = Math.min(TERRACE.steps, Math.floor((r - from) / (TERRACE.stepM * scale)) + 1);
  return step * TERRACE.riseM * scale;
}

/**
 * The old quarry round the arena: a shelf of cut stone stacked to be carted off, barrels, lanterns, a cart on its track
 * and the crane; behind them the cut steps rise in great courses (the giants fight here, so they're built to their
 * scale), scrub on their ledges and pines along the top, the land beyond fading into dust.
 */
export function quarryLayout(radius: number): Placed[] {
  const rand = seededRandom(41), placed: Placed[] = [], scale = radius / TERRACE.modelRadius;
  const pick = (w: Record<string, number>) => pickVariant(rand, w as Record<ModelName | TreeName, number>);
  for (let k = 0; k < TERRACE.segments; k++) {
    placed.push({ name: "arena-quarry-terrace", spot: { x: 0, z: 0, scale, yaw: (k / TERRACE.segments) * Math.PI * 2 } });
  }
  placed.push({ name: "arena-quarry-crane", spot: { ...at(CRANE_RAD, radius + 2), scale: 1.35, yaw: CRANE_RAD } });
  placed.push({ name: "arena-quarry-track", spot: { ...at(CART_RAD, radius + 2.4), scale: 1, yaw: CART_RAD + Math.PI / 2 } });
  placed.push({ name: "arena-quarry-cart", spot: { ...at(CART_RAD - 0.06, radius + 2.4), scale: 1,
    yaw: CART_RAD + Math.PI / 2 } });
  for (const a of LANTERNS_RAD) {
    placed.push({ name: "arena-quarry-lantern", spot: { ...at(a, radius + LANTERN_M + 0.5), scale: 1, yaw: a } });
  }
  const busy = [CRANE_RAD, CART_RAD], shelf = 26;
  for (let i = 0; i < shelf; i++) {
    const a = ((i + rand() * 0.5) / shelf) * Math.PI * 2;
    if (busy.some((b) => Math.abs(wrapAngle(a - b)) < 0.32)) continue;
    placed.push({ name: pick(SHELF), spot: { ...at(a, radius + 1.4 + rand() * 1.4), scale: 0.85 + rand() * 0.35,
      yaw: a + (rand() - 0.5) * 0.5 } });
  }
  const from = (TERRACE.modelRadius + TERRACE.fromM) * scale;
  for (let k = 0; k < TERRACE.steps; k++) {
    // Scrub and fallen stone on each ledge, toward its back where they don't hide the step below.
    const r0 = from + (k + 0.55) * TERRACE.stepM * scale, y = (k + 1) * TERRACE.riseM * scale;
    for (let n = 0; n < 7 + k; n++) {
      const a = rand() * Math.PI * 2, r = r0 + rand() * 0.8;
      placed.push({ name: pick(LEDGE), spot: { ...at(a, r), y, scale: 0.8 + rand() * 0.6, yaw: rand() * 6 }, shadow: false });
    }
  }
  const top = from + TERRACE.steps * TERRACE.stepM * scale, topY = TERRACE.steps * TERRACE.riseM * scale;
  for (const spot of clearSpots(rand, { count: 60, near: top + 1, far: top + 22, spacing: 3.2, minScale: 1,
    maxScale: 1.5, keepOut: [] })) {
    placed.push({ name: pick(RIM), spot: { ...spot, y: topY }, shadow: false });
  }
  return placed;
}
