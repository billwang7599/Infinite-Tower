import { seededRandom, wrapAngle } from "@infinite-tower/shared";
import type { ModelName } from "../../models/catalog.js";
import { clearSpots, pickVariant, type KeepOut } from "../../models/place.js";
import type { Placed } from "../models.js";

/** Where the woodsman's forge stands at the clearing's edge, ahead and right of where a fight starts, facing it. */
export const SMITHY_ANGLE = 0.6;
/** The clearing's landmark, the great oak: ahead and left, so it and the forge frame the view at the start. */
export const OAK_ANGLE = -0.42;
const RING_STONES = 26;
/** The ring opens this far either side of the smithy and the oak, so they're seen from inside. */
const GAP_RAD = 0.24;
const NEAR_GREEN = { "arena-fern": 3, "arena-shrub-a": 2, "arena-shrub-b": 2, "arena-mushrooms": 1, "arena-rock-c": 1 };
const TREES = { "arena-pine-a": 4, "arena-pine-b": 3, "arena-tree-a": 3, "arena-tree-b": 2 };
const GROUND = { "arena-rock-a": 2, "arena-rock-b": 2, "arena-stump": 2, "arena-log": 1, "arena-shrub-a": 3 };

const at = (a: number, r: number) => ({ x: Math.sin(a) * r, z: Math.cos(a) * r });

/**
 * The clearing round the arena: a ring of old standing stones just past the fight's wall with ferns and shrubs at their
 * feet, opened before a smith's forge and before the great oak; then rocks, stumps and a wood of pines and oaks
 * thickening outward, and far trees fading into the haze.
 */
export function clearingLayout(radius: number): Placed[] {
  const rand = seededRandom(11), placed: Placed[] = [];
  const pick = (w: Record<string, number>) => pickVariant(rand, w as Record<ModelName, number>);
  const put = (name: ModelName, p: { x: number; z: number }, scale: number, yaw: number, shadow = true) =>
    placed.push({ name, spot: { ...p, scale, yaw }, shadow });

  for (let i = 0; i < RING_STONES; i++) {
    const a = ((i + rand() * 0.4) / RING_STONES) * Math.PI * 2, r = radius + 1.2 + rand() * 0.3;
    if ([SMITHY_ANGLE, OAK_ANGLE].some((o) => Math.abs(wrapAngle(a - o)) < GAP_RAD)) continue;
    put(rand() < 0.55 ? "arena-menhir" : "arena-menhir-b", at(a, r), 0.85 + rand() * 0.35, a + (rand() - 0.5) * 0.5);
    put(pick(NEAR_GREEN), at(a + 0.08 + rand() * 0.06, r + 0.6 + rand() * 0.8), 0.8 + rand() * 0.5, rand() * 6, false);
  }

  put("forge", at(SMITHY_ANGLE, radius + 4.6), 1, SMITHY_ANGLE);
  put("anvil", at(SMITHY_ANGLE - 0.05, radius + 2.6), 1, SMITHY_ANGLE + 0.9);
  put("arena-oak-great", at(OAK_ANGLE, radius + 7.5), 1.05, 0.4);
  const keep: KeepOut[] = [{ ...at(SMITHY_ANGLE, radius + 3.8), radius: 4 }, { ...at(OAK_ANGLE, radius + 7.5), radius: 7 }];

  const ground = clearSpots(rand, {
    count: 22, near: radius + 2.5, far: radius + 12, spacing: 2.5, minScale: 0.7, maxScale: 1.3, keepOut: keep,
  });
  for (const spot of ground) placed.push({ name: pick(GROUND), spot });
  const wood = clearSpots(rand, {
    count: 80, near: radius + 5, far: radius + 30, spacing: 2.8, minScale: 0.85, maxScale: 1.35,
    keepOut: [...keep, ...ground.map((s) => ({ x: s.x, z: s.z, radius: 1.5 }))],
  });
  for (const spot of wood) placed.push({ name: pick(TREES), spot, shadow: Math.hypot(spot.x, spot.z) < radius + 18 });
  for (const spot of clearSpots(rand, { count: 90, near: radius + 31, far: radius + 56, spacing: 3.4, minScale: 1.1,
    maxScale: 1.6, keepOut: [] })) {
    placed.push({ name: pick(TREES), spot, shadow: false });
  }
  return placed;
}
