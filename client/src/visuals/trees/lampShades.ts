/** The shadows trees cast from the map's own lights (campfires, lanterns): a light's trees stay put, so its shapes are
 * placed only when the trees held change. */
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import type { MapLight, Sky } from "../sky/sky.js";
import { crowd, type Crowd } from "./crowd.js";
import type { Standing } from "./standing.js";
import type { TreeName } from "./treeCatalog.js";
import type { TreeModel } from "./treeModels.js";

/** `material`: told by part, for the leaves' cut-out shape. `layer`: what no camera draws. */
export interface ShadeLook { root: TransformNode; layer: number; material(part: "bark" | "leaves"): Crowd["mesh"]["material"] }

export function lampShades(
  lights: readonly MapLight[], models: ReadonlyMap<TreeName, TreeModel>, sky: Pick<Sky, "castShadows">, look: ShadeLook,
): { place(trees: ReadonlyMap<TreeName, readonly Standing[]>): void } {
  const crowds = new Map<string, Crowd>();
  const made = (light: MapLight, k: number, name: TreeName, part: "bark" | "leaves"): Crowd | null => {
    const key = `trees-lamp-${k}-${name}-${part}`, kept = crowds.get(key), shape = models.get(name)?.mid[part];
    if (kept || !shape) return kept ?? null;
    const c = crowd(shape, key, look.material(part)!, look.root);
    c.mesh.layerMask = look.layer;
    sky.castShadows(c.mesh, light);
    crowds.set(key, c);
    return c;
  };
  return {
    place(trees) {
      lights.forEach((light, k) => {
        for (const [name, all] of trees) {
          const lit = all.filter((t) => Math.hypot(t.x - light.at.x, t.z - light.at.z) < light.rangeM);
          for (const part of ["bark", "leaves"] as const) {
            if (lit.length || crowds.has(`trees-lamp-${k}-${name}-${part}`)) made(light, k, name, part)?.show(lit);
          }
        }
      });
    },
  };
}
