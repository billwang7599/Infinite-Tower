import { seededRandom, wrapAngle } from "@infinite-tower/shared";
import type { ModelName } from "../../models/catalog.js";
import type { TreeName } from "../../trees/treeCatalog.js";
import { clearSpots, pickVariant, type KeepOut } from "../../models/place.js";
import type { Placed } from "../models.js";

/** Where the woodsman's forge stands at the clearing's edge, ahead and right of where a fight starts, facing it. */
export const SMITHY_ANGLE = 0.6;
/** The clearing's landmark, the great oak: ahead and left, so it and the forge frame the view at the start. */
export const OAK_ANGLE = -0.42;
/** The old ring's standing stones, fallen and robbed by now: a few leaning groups with gaps between, never a fence. Each
 * a group's angle and its stones' sizes. */
const STONE_GROUPS: readonly (readonly [number, readonly number[]])[] = [
  [0.14, [1.35, 0.8]], [1.12, [1.5, 1.05, 0.7]], [1.95, [0.95]], [2.62, [0.75, 1.6]], [3.5, [1.2, 0.85, 1.45]],
  [4.35, [1.0]], [4.95, [1.65, 0.9, 0.7]], [5.55, [1.1]],
];
/** The stones' models stand this far above their own ground (m at scale 1), so they're set down by it, a little sunk. */
export const MENHIR_FOOT_M = { "arena-menhir": 1.224, "arena-menhir-b": 0.888 };
const SUNK_M = 0.12;
/** Low growth and stone between the groups. */
const BETWEEN = 30;
const LOW = { "arena-shrub-a": 3, "arena-shrub-b": 3, "arena-fern": 4, "arena-rock-a": 2, "arena-rock-b": 2, "arena-rock-c": 2,
  "arena-mushrooms": 2, "tree-stump": 1 };
/** The ring opens this far either side of the smithy and the oak, so they're seen from inside. */
const GAP_RAD = 0.24;
const NEAR_GREEN = { "arena-fern": 3, "arena-shrub-a": 2, "arena-shrub-b": 2, "arena-mushrooms": 1, "arena-rock-c": 1 };
const TREES = { "tree-pine-a": 3, "tree-pine-b": 2, "tree-pine-c": 2, "tree-oak-a": 2, "tree-oak-b": 2, "tree-oak-c": 1, "tree-birch-a": 1, "tree-birch-b": 1 };
const GROUND = { "arena-rock-a": 2, "arena-rock-b": 2, "tree-stump": 2, "tree-log": 1, "arena-shrub-a": 3 };

const at = (a: number, r: number) => ({ x: Math.sin(a) * r, z: Math.cos(a) * r });

/**
 * The clearing round the arena: what's left of a ring of standing stones just past the fight's wall, in uneven
 * groups with ferns and shrubs between, opened before a smith's forge and before the great oak; then rocks,
 * stumps and a wood of pines and oaks
 * thickening outward, and far trees fading into the haze.
 */
export function clearingLayout(radius: number): Placed[] {
  const rand = seededRandom(11), placed: Placed[] = [];
  const pick = (w: Record<string, number>) => pickVariant(rand, w as Record<ModelName | TreeName, number>);
  const put = (name: ModelName | TreeName, p: { x: number; z: number }, scale: number, yaw: number, shadow = true) =>
    placed.push({ name, spot: { ...p, scale, yaw }, shadow });

  const open = (a: number) => [SMITHY_ANGLE, OAK_ANGLE].some((o) => Math.abs(wrapAngle(a - o)) < GAP_RAD);
  for (const [angle, sizes] of STONE_GROUPS) {
    sizes.forEach((size, i) => {
      const a = angle + (i - (sizes.length - 1) / 2) * 0.105 + (rand() - 0.5) * 0.03, r = radius + 0.35 + 0.72 * size + rand() * 0.5;
      const name = size > 1.15 || rand() < 0.4 ? "arena-menhir" : "arena-menhir-b";
      const spot = { ...at(a, r), y: -(MENHIR_FOOT_M[name] + SUNK_M) * size, scale: size, yaw: a + (rand() - 0.5) * 1.2 };
      placed.push({ name, spot });
      put(pick(NEAR_GREEN), at(a + 0.05 + rand() * 0.04, r + 0.5 + rand() * 0.7), 0.7 + rand() * 0.6, rand() * 6, false);
    });
  }
  for (let i = 0; i < BETWEEN; i++) {
    const a = ((i + rand() * 0.9) / BETWEEN) * Math.PI * 2;
    if (open(a) || STONE_GROUPS.some(([g, s]) => Math.abs(wrapAngle(a - g)) < 0.06 + 0.05 * s.length) || rand() < 0.2) continue;
    put(pick(LOW), at(a, radius + 2.1 + rand() * 1.5), 0.6 + rand() * 0.75, rand() * 6);
  }

  put("forge", at(SMITHY_ANGLE, radius + 4.6), 1, SMITHY_ANGLE);
  put("anvil", at(SMITHY_ANGLE - 0.05, radius + 2.6), 1, SMITHY_ANGLE + 0.9);
  put("tree-oak-great", at(OAK_ANGLE, radius + 7.5), 1.05, 0.4);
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
