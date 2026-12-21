import type { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import type { ArenaScene } from "../../battle/scene.js";
import type { ModelName } from "../../models/catalog.js";
import { placeModel } from "../../models/load.js";
import type { PropSpot } from "../../models/place.js";
import { clearingLayout } from "./layout.js";

/**
 * The Blender-made props round the clearing (models/): its ring stones, trees, rocks and a smith's forge and anvil.
 * Decoration only, beyond the arena's wall: they do nothing, and no fighter can reach them.
 */
export function scenery(ctx: ArenaScene, root: TransformNode, radius: number): void {
  const by = new Map<ModelName, PropSpot[]>();
  for (const { name, spot } of clearingLayout(radius)) by.set(name, [...by.get(name) ?? [], spot]);
  for (const [name, at] of by) void placeModel(ctx, root, name, at);
}
