import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import type { Scene } from "@babylonjs/core/scene.js";

/** A plain material of one color, not shiny unless `specular` says so (tree bark, leaves, the boar's hide). */
export function colorMaterial(scene: Scene, name: string, color: Color3, specular = Color3.Black()): StandardMaterial {
  const m = new StandardMaterial(name, scene);
  m.diffuseColor = color;
  m.specularColor = specular;
  return m;
}
