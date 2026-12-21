import type { Material } from "@babylonjs/core/Materials/material.js";
import type { MaterialDefines } from "@babylonjs/core/Materials/materialDefines.js";
import { MaterialPluginBase } from "@babylonjs/core/Materials/materialPluginBase.js";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh.js";
import type { Observable } from "@babylonjs/core/Misc/observable.js";
import { DITHER_PLAIN_GLSL } from "./dither.js";

/** Passes being drawn right now that take a dithered part as see-through (nested binds counted). */
let seeThroughPasses = 0;

/** A render target's bind and unbind (a shadow map, the depth and normal buffer). */
export interface Pass<T> { onBeforeBindObservable: Observable<T>; onAfterUnbindObservable: Observable<T> }

/**
 * While this pass draws, a dithered part counts as see-through: a shadow map's shadow is as faint as it's drawn, and
 * the depth buffer (the pixel outline's, the pixel blocks') leaves it out as it would a see-through one.
 */
export function seeThroughWhile<T>(pass: Pass<T> | null | undefined): void {
  pass?.onBeforeBindObservable.add(() => { seeThroughPasses++; });
  pass?.onAfterUnbindObservable.add(() => { seeThroughPasses = Math.max(0, seeThroughPasses - 1); });
}

/**
 * A cel-shaded part faded out of the view's way (or dissolving) is drawn screen-door (dither.ts): opaque, in the
 * opaque pass, so its depth sorts like a whole one's (an outline hull can't show through it). Only the passes marked
 * by seeThroughWhile still take it as see-through.
 */
export function ditherFades(material: Material): void {
  const blends = material.needAlphaBlendingForMesh.bind(material);
  material.needAlphaBlendingForMesh = (mesh: AbstractMesh) => mesh.visibility < 1 ? seeThroughPasses > 0 : blends(mesh);
}

/** For a fighter's part that isn't cel shaded (an unlit eye): gone while its body is faded (dither.ts). */
export class DitherPlugin extends MaterialPluginBase {
  static readonly NAME = "Dither";

  constructor(material: Material) {
    super(material, DitherPlugin.NAME, 210, { DITHER: false });
    this._enable(true);
  }

  override getClassName(): string { return "DitherPlugin"; }

  override prepareDefines(defines: MaterialDefines): void {
    defines["DITHER"] = true;
  }

  override getCustomCode(shaderType: string): Record<string, string> | null {
    return shaderType === "fragment" ? { CUSTOM_FRAGMENT_BEFORE_FRAGCOLOR: `#ifdef DITHER\n${DITHER_PLAIN_GLSL}\n#endif` } : null;
  }
}

/** Fades a part that isn't cel shaded screen-door too (once per material). */
export function ditherPlain(material: Material): void {
  if (material.pluginManager?.getPlugin(DitherPlugin.NAME)) return;
  new DitherPlugin(material);
  ditherFades(material);
}
