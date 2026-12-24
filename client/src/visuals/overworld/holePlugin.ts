/**
 * The hole a thing opens round a walker it hides (hole.ts), as a plugin on the materials buildings, walls, statues,
 * awnings and trees are drawn with. Each mesh opens on its own (a material is shared by every house); a mesh not open
 * is drawn exactly as before, opaque, in the opaque pass. Shadow maps and depth passes draw with their own shaders, so
 * a building keeps its whole shadow.
 */
import type { Material } from "@babylonjs/core/Materials/material.js";
import type { MaterialDefines } from "@babylonjs/core/Materials/materialDefines.js";
import { MaterialPluginBase } from "@babylonjs/core/Materials/materialPluginBase.js";
import { ShaderLanguage } from "@babylonjs/core/Materials/shaderLanguage.js";
import type { UniformBuffer } from "@babylonjs/core/Materials/uniformBuffer.js";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh.js";
import type { SubMesh } from "@babylonjs/core/Meshes/subMesh.js";
import type { Vec3 } from "@infinite-tower/shared";
import { HOLE_GLSL, holeAim } from "./hole.js";

const openOf = new WeakMap<AbstractMesh, { open: number; wide: number; near: number }>();
/** Where the eye and the walker's middle are this frame: one for every plugin. */
const view = { eye: { x: 0, y: 0, z: 0 }, at: { x: 0, y: 0, z: 0 } };

export const holeOpenOf = (mesh: AbstractMesh): number => openOf.get(mesh)?.open ?? 0;
export const holeWideOf = (mesh: AbstractMesh): number => openOf.get(mesh)?.wide ?? 0;

export const holeNearOf = (mesh: AbstractMesh): number => openOf.get(mesh)?.near ?? 0;

/** `wide`: the camera is inside it, so all of it nearer than the walker goes. `near`: what's in the eye's face goes. */
export function setHoleOpen(mesh: AbstractMesh, open: number, wide = 0, near = 0): void {
  if (open > 0 || near > 0) openOf.set(mesh, { open, wide, near });
  else openOf.delete(mesh);
}

export function aimHole(eye: Vec3, feet: Vec3): void {
  view.eye = { x: eye.x, y: eye.y, z: eye.z };
  view.at = holeAim(feet);
}

class HolePlugin extends MaterialPluginBase {
  static readonly NAME = "WalkerHole";

  constructor(material: Material) {
    super(material, HolePlugin.NAME, 120, { WALKHOLE: true }, true, false);
    // Asked before turning on, or Babylon never calls hardBindForSubMesh and every mesh draws shut.
    this.registerForExtraEvents = true;
    this._enable(true);
  }

  override getClassName(): string { return "WalkerHolePlugin"; }

  override isCompatible(language: ShaderLanguage): boolean { return language === ShaderLanguage.GLSL; }

  override prepareDefines(defines: MaterialDefines): void { defines["WALKHOLE"] = true; }

  override getUniforms() {
    return {
      ubo: [
        { name: "holeEye", size: 3, type: "vec3" }, { name: "holeAt", size: 3, type: "vec3" },
        { name: "holeOpen", size: 1, type: "float" }, { name: "holeWide", size: 1, type: "float" },
        { name: "holeNear", size: 1, type: "float" },
      ],
      fragment: "uniform vec3 holeEye;\nuniform vec3 holeAt;\nuniform float holeOpen;\nuniform float holeWide;\nuniform float holeNear;",
    };
  }

  // Bound for every mesh drawn, not only when the material rebinds: each mesh has its own opening.
  override hardBindForSubMesh(ubo: UniformBuffer, _scene: unknown, _engine: unknown, subMesh: SubMesh): void {
    const { eye, at } = view;
    ubo.updateFloat3("holeEye", eye.x, eye.y, eye.z);
    ubo.updateFloat3("holeAt", at.x, at.y, at.z);
    const mesh = subMesh.getMesh();
    ubo.updateFloat("holeOpen", holeOpenOf(mesh));
    ubo.updateFloat("holeWide", holeWideOf(mesh));
    ubo.updateFloat("holeNear", holeNearOf(mesh));
  }

  override getCustomCode(shaderType: string): Record<string, string> | null {
    return shaderType === "fragment" ? { CUSTOM_FRAGMENT_MAIN_BEGIN: `#ifdef WALKHOLE\n${HOLE_GLSL}\n#endif` } : null;
  }
}

/**
 * Lets a material's meshes open round the walker (once per material). Call it as the material is made, before anything
 * draws with it: a plugin changes the layout of what the shader reads, and Babylon then rebuilds only the meshes in the
 * scene, so a chunk out of view kept its old shader and came back black (sharedMaterials.test.ts).
 */
export function holeIn(material: Material | null | undefined): void {
  if (!material || material.pluginManager?.getPlugin(HolePlugin.NAME)) return;
  new HolePlugin(material);
}
