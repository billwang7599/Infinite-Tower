import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { Texture } from "@babylonjs/core/Materials/Textures/texture.js";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { holeIn } from "../overworld/holePlugin.js";
import { SMOOTH_MODEL_TONE } from "../overworld/smooth.js";
import { landCost } from "../overworld/landTier.js";
import type { Span } from "./detail.js";
import { treeUrl } from "./treeCatalog.js";
import { treeIn, type TreePart } from "./treePlugin.js";

const pictures = new WeakMap<Scene, Map<string, Texture>>();

/** One of the trees' pictures (art-lab/blender/trees/pictures.py), once a scene. */
export function treePicture(scene: Scene, file: string): Texture {
  let own = pictures.get(scene);
  if (!own) pictures.set(scene, own = new Map());
  let t = own.get(file);
  if (!t) {
    t = new Texture(treeUrl(import.meta.env?.BASE_URL ?? "/", file), scene, { invertY: false });
    t.anisotropicFilteringLevel = 4;
    own.set(file, t);
  }
  return t;
}

/** A tree's bark or its leaves, drawn over `span`; the walker's hole opens it as it does whatever hides them. */
export function treeMaterial(scene: Scene, part: TreePart, name: string, span: () => Span): StandardMaterial {
  const m = new StandardMaterial(`tree-${part}-${name}`, scene);
  m.specularColor = Color3.Black();
  m.diffuseColor = Color3.White().scale(SMOOTH_MODEL_TONE);
  if (part === "bark") {
    m.diffuseTexture = treePicture(scene, "tree-bark.webp");
    if (landCost().groundShader) m.bumpTexture = treePicture(scene, "tree-bark-relief.webp");
  } else {
    const leaves = treePicture(scene, "tree-leaves.webp");
    leaves.hasAlpha = true;
    leaves.wrapU = leaves.wrapV = Texture.CLAMP_ADDRESSMODE;
    m.diffuseTexture = leaves;
    // Tested, not blended: a picture with alpha is, while no mode is set. Set, the test would come last, after the light.
    m.alphaCutOff = 0.4;
    // Seen from both sides alike, their light by the crown's roundness, not by which side of a leaf shows.
    m.backFaceCulling = false;
    m.twoSidedLighting = false;
  }
  treeIn(m, part, span);
  holeIn(m);
  return m;
}
