import { seededRandom, wrapAngle } from "@infinite-tower/shared";
import type { ModelName } from "../../models/catalog.js";
import { clearSpots, pickVariant, type KeepOut, type PropSpot } from "../../models/place.js";

/** One model standing at one spot. */
export interface Placed { name: ModelName; spot: PropSpot }

/** Where the woodsman's forge stands at the clearing's edge, ahead and right of where a fight starts, facing it. */
export const SMITHY_ANGLE = 0.6;
const RING_STONES = 30;
/** The ring opens this far either side of the smithy, so it's seen from inside. */
const SMITHY_GAP_RAD = 0.24;
const RING: Partial<Record<ModelName, number>> = { "ring-a": 3, "ring-b": 4, "ring-c": 3 };
const TREES: Partial<Record<ModelName, number>> = { "pine-a": 4, "pine-b": 3, "pine-c": 2, "oak-a": 2, "oak-b": 2, "birch-a": 2 };
const ROCKS: Partial<Record<ModelName, number>> = { "rock-a": 3, "rock-b": 1, "rock-c": 2 };

/**
 * The clearing's Blender-made props (models/): its ring of standing stones just outside the arena's wall, opened
 * before a smith's forge and anvil, then rocks and a wood of trees. All of it beyond the wall, where no fighter goes,
 * so none of it needs to block anything.
 */
export function clearingLayout(radius: number): Placed[] {
  const rand = seededRandom(11);
  const placed: Placed[] = [];
  const pick = (weights: Partial<Record<ModelName, number>>) => pickVariant(rand, weights as Record<ModelName, number>);

  for (let i = 0; i < RING_STONES; i++) {
    const a = ((i + rand() * 0.4) / RING_STONES) * Math.PI * 2, r = radius + 0.75 + rand() * 0.35;
    const name = pick(RING), yaw = a + (rand() - 0.5) * 0.4, scale = 0.85 + rand() * 0.25;
    if (Math.abs(wrapAngle(a - SMITHY_ANGLE)) < SMITHY_GAP_RAD) continue;
    placed.push({ name, spot: { x: Math.sin(a) * r, z: Math.cos(a) * r, scale, yaw } });
  }

  const along = (r: number, angle = SMITHY_ANGLE) => ({ x: Math.sin(angle) * r, z: Math.cos(angle) * r });
  placed.push({ name: "forge", spot: { ...along(radius + 4.6), scale: 1, yaw: SMITHY_ANGLE } });
  placed.push({ name: "anvil", spot: { ...along(radius + 2.6, SMITHY_ANGLE - 0.05), scale: 1, yaw: SMITHY_ANGLE + 0.9 } });
  const smithy: KeepOut = { ...along(radius + 3.8), radius: 4 };

  const rocks = clearSpots(rand, {
    count: 12, near: radius + 2.5, far: radius + 9, spacing: 2.5, minScale: 0.6, maxScale: 1.3, keepOut: [smithy],
  });
  const trees = clearSpots(rand, {
    count: 75, near: radius + 4, far: radius + 30, spacing: 2.6, minScale: 0.8, maxScale: 1.3,
    keepOut: [smithy, ...rocks.map((s) => ({ x: s.x, z: s.z, radius: 1.5 }))],
  });
  for (const spot of rocks) placed.push({ name: pick(ROCKS), spot });
  for (const spot of trees) placed.push({ name: pick(TREES), spot });
  return placed;
}
