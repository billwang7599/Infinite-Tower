/**
 * The smithy's shaders, built behind the title. Its forge and anvil stand in one chunk of the Market Ward and wear
 * materials nothing else does, so the first walk past the fountain built three shaders in the frames they came into
 * view, up to a fifth of a second in Firefox, which compiles in the frame.
 */
import { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { ShaderWarmer } from "../battle/warm.js";
import type { ModelName } from "../models/catalog.js";
import { instanceModel } from "../models/load.js";
import { detach } from "./terrain.js";
import type { SceneryModels } from "./sceneryDrawn.js";

const SMITHY: readonly ModelName[] = ["forge", "anvil"];

export interface SmithyWarm {
  /** Builds for `budgetMs` (one shader at least); true once all are built. */
  step(budgetMs: number): boolean;
  dispose(): void;
}

/** Each part once, placed as a chunk places it, so it builds the very shader the chunk will ask for; never drawn. They're
 * kept while the world is, or the shaders would go with them. `also`: other shapes to ready with them (the trees). */
export function warmSmithy(scene: Scene, models: Pick<SceneryModels, "parts"> | null, also: readonly Mesh[] = []): SmithyWarm {
  const root = new TransformNode("smithy-warm", scene), warmer = new ShaderWarmer();
  for (const name of SMITHY) {
    const model = models?.parts.get(name);
    if (model) instanceModel(model, root, `warm-${name}`, [{ x: 0, z: 0, scale: 1, yaw: 0 }], null);
  }
  const meshes = root.getChildMeshes();
  detach(scene, meshes);
  warmer.reset([...meshes, ...also]);
  return { step: (budgetMs) => warmer.step(budgetMs), dispose: () => root.dispose(false, false) };
}
