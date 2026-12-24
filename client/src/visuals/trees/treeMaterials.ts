import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { Texture } from "@babylonjs/core/Materials/Textures/texture.js";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { holeIn } from "../overworld/holePlugin.js";
import { SMOOTH_MODEL_TONE } from "../overworld/smooth.js";
import { landCost } from "../overworld/landTier.js";
import type { Span } from "./detail.js";
import { treeUrl } from "./treeCatalog.js";
import { treeIn, type TreePart, type TreeUse } from "./treePlugin.js";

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

/** The trees' own pictures, asked for early. */
export function preloadTreePictures(scene: Scene): void {
  for (const file of ["tree-bark.webp", "tree-bark-relief.webp", "tree-leaves.webp", "tree-far.webp"]) treePicture(scene, file);
}

/** A tree's bark, its leaves or its far picture, drawn over `span`; the walker's hole opens it as it does whatever hides them. */
export function treeMaterial(scene: Scene, part: TreePart, name: string, span: () => Span, use: TreeUse = "land"): StandardMaterial {
  const m = new StandardMaterial(`tree-${part}-${name}${use === "depth" ? "-depth" : ""}`, scene);
  m.disableLighting = use === "depth";
  m.specularColor = Color3.Black();
  m.diffuseColor = Color3.White().scale(SMOOTH_MODEL_TONE);
  if (part === "bark") {
    m.diffuseTexture = treePicture(scene, "tree-bark.webp");
    if (landCost().groundShader && use !== "depth") m.bumpTexture = treePicture(scene, "tree-bark-relief.webp");
  } else {
    const leaves = treePicture(scene, part === "far" ? "tree-far.webp" : "tree-leaves.webp");
    leaves.hasAlpha = true;
    leaves.wrapU = leaves.wrapV = Texture.CLAMP_ADDRESSMODE;
    m.diffuseTexture = leaves;
    // Tested, not blended: a picture with alpha is, while no mode is set. Set, the test would come last, after the light.
    m.alphaCutOff = 0.4;
    // Seen from both sides alike, their light by the crown's roundness, not by which side of a leaf shows.
    m.backFaceCulling = false;
    m.twoSidedLighting = false;
  }
  treeIn(m, part, span, use);
  holeIn(m);
  return m;
}
