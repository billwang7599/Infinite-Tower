/**
 * The lens cut: with the eye in your head (backed to the wall, aiming), a held weapon's pixels nearer the eye than the
 * lens fade's clear edge (occlusion.ts' LENS_FADE) aren't drawn. A foe pressed in swings its blade through where the eye
 * is: drawn whole there it's a slab across the view, faded it's a grey haze, hidden whole its wind-up is gone. Cut, the
 * hilt, the hand and the far blade still show. A plugin on the weapons' materials; each mesh is cut only if marked (a
 * material may be shared with a body). Shadow maps draw with their own shaders. Only drawing changes.
 */
import type { Material } from "@babylonjs/core/Materials/material.js";
import type { MaterialDefines } from "@babylonjs/core/Materials/materialDefines.js";
import { MaterialPluginBase } from "@babylonjs/core/Materials/materialPluginBase.js";
import { ShaderLanguage } from "@babylonjs/core/Materials/shaderLanguage.js";
import type { UniformBuffer } from "@babylonjs/core/Materials/uniformBuffer.js";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh.js";
import type { SubMesh } from "@babylonjs/core/Meshes/subMesh.js";
import type { Vec3 } from "@infinite-tower/shared";
import { LENS_FADE } from "./occlusion.js";

const cut = new WeakSet<AbstractMesh>();
/** This frame's eye, and how far round it marked parts are cut (0: none, the eye isn't in your head). */
const lens = { eye: { x: 0, y: 0, z: 0 }, radiusM: 0 };

export const LENS_CUT_GLSL = "if (lensCutM > 0.0 && distance(vPositionW, lensCutEye) < lensCutM) discard;";

/** Marks a held weapon's parts to be cut at the lens, and puts the cut on their materials. */
export function cutAtLens<T extends AbstractMesh>(parts: readonly T[]): readonly T[] {
  for (const p of parts) {
    cut.add(p);
    lensCutIn(p.material);
  }
  return parts;
}

export const cutsAtLens = (mesh: AbstractMesh): boolean => cut.has(mesh);

/** Each frame: the eye when it's in your head, else null (nothing is cut). */
export function aimLensCut(eye: Vec3 | null): void {
  lens.eye = eye ?? lens.eye;
  lens.radiusM = eye ? LENS_FADE.clearM : 0;
}

/** The cut `mesh` is drawn with this frame. */
export const lensCutOf = (mesh: AbstractMesh): { eye: Vec3; radiusM: number } =>
  ({ eye: lens.eye, radiusM: cut.has(mesh) ? lens.radiusM : 0 });

class LensCutPlugin extends MaterialPluginBase {
  static readonly NAME = "LensCut";

  constructor(material: Material) {
    super(material, LensCutPlugin.NAME, 130, { LENSCUT: true }, true, false);
    // Asked before turning on, or Babylon never calls hardBindForSubMesh.
    this.registerForExtraEvents = true;
    this._enable(true);
  }

  override getClassName(): string { return "LensCutPlugin"; }

  override isCompatible(language: ShaderLanguage): boolean { return language === ShaderLanguage.GLSL; }

  override prepareDefines(defines: MaterialDefines): void { defines["LENSCUT"] = true; }

  override getUniforms() {
    return {
      ubo: [{ name: "lensCutEye", size: 3, type: "vec3" }, { name: "lensCutM", size: 1, type: "float" }],
      fragment: "uniform vec3 lensCutEye;\nuniform float lensCutM;",
    };
  }

  // Bound for every mesh drawn: a material may be shared by a weapon and a body.
  override hardBindForSubMesh(ubo: UniformBuffer, _scene: unknown, _engine: unknown, subMesh: SubMesh): void {
    const { eye, radiusM } = lensCutOf(subMesh.getMesh());
    ubo.updateFloat3("lensCutEye", eye.x, eye.y, eye.z);
    ubo.updateFloat("lensCutM", radiusM);
  }

  override getCustomCode(shaderType: string): Record<string, string> | null {
    return shaderType === "fragment" ? { CUSTOM_FRAGMENT_MAIN_BEGIN: `#ifdef LENSCUT\n${LENS_CUT_GLSL}\n#endif` } : null;
  }
}

/** Lets a material's marked meshes be cut at the lens (once per material). */
export function lensCutIn(material: Material | null | undefined): void {
  if (!material || material.pluginManager?.getPlugin(LensCutPlugin.NAME)) return;
  new LensCutPlugin(material);
}
