import type { TransformNode } from "@babylonjs/core";
import { seededRandom } from "@infinite-tower/shared";
import type { ArenaScene } from "../../battle/scene.js";
import type { ModelName } from "../../models/catalog.js";
import { placeModel } from "../../models/load.js";
import { clearSpots, pickVariant, type KeepOut, type PropSpot } from "../../models/place.js";

/** Where the woodsman's forge stands at the clearing's edge, ahead and right of where a fight starts, facing it. */
const SMITHY_ANGLE = 0.6;
const TREES: Partial<Record<ModelName, number>> = { "pine-a": 4, "pine-b": 3, "pine-c": 2, "oak-a": 2, "oak-b": 2, "birch-a": 2 };
const ROCKS: Partial<Record<ModelName, number>> = { "rock-a": 3, "rock-b": 1, "rock-c": 2 };

/**
 * The Blender-made props round the clearing (models/): trees, rocks and a smith's forge and anvil. Decoration only,
 * outside the fighting space: they block nothing and do nothing.
 */
export function scenery(ctx: ArenaScene, root: TransformNode, radius: number): void {
  const rand = seededRandom(11);
  const along = (r: number, angle = SMITHY_ANGLE) => ({ x: Math.sin(angle) * r, z: Math.cos(angle) * r });
  const forge = { ...along(radius + 4), scale: 1, yaw: SMITHY_ANGLE };
  const anvil = { ...along(radius + 2.3, SMITHY_ANGLE - 0.08), scale: 1, yaw: SMITHY_ANGLE + 0.9 };
  const smithy: KeepOut = { ...along(radius + 3.5), radius: 4 };
  void placeModel(ctx, root, "forge", [forge]);
  void placeModel(ctx, root, "anvil", [anvil]);

  const rocks = clearSpots(rand, {
    count: 12, near: radius + 2, far: radius + 9, spacing: 2.5, minScale: 0.6, maxScale: 1.3, keepOut: [smithy],
  });
  const trees = clearSpots(rand, {
    count: 75, near: radius + 4, far: radius + 30, spacing: 2.6, minScale: 0.8, maxScale: 1.3,
    keepOut: [smithy, ...rocks.map((s) => ({ x: s.x, z: s.z, radius: 1.5 }))],
  });
  for (const [spots, weights] of [[trees, TREES], [rocks, ROCKS]] as const) {
    const by = new Map<ModelName, PropSpot[]>();
    for (const spot of spots) {
      const name = pickVariant(rand, weights as Record<ModelName, number>);
      by.set(name, [...(by.get(name) ?? []), spot]);
    }
    for (const [name, at] of by) void placeModel(ctx, root, name, at);
  }
}

