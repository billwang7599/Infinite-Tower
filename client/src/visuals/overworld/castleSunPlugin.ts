/**
 * The castle's own sun (castleSun.ts), as a plugin on its material: each light's diffuse goes through one function, and
 * the sun's (told apart by its colour, which no other light shares) is redrawn in the castle's colour at the same
 * brightness. The lamps, the sky light and its fill are drawn exactly as before.
 */
import type { Color3 } from "@babylonjs/core/Maths/math.color.js";
import type { Material } from "@babylonjs/core/Materials/material.js";
import type { MaterialDefines } from "@babylonjs/core/Materials/materialDefines.js";
import { MaterialPluginBase } from "@babylonjs/core/Materials/materialPluginBase.js";
import { ShaderLanguage } from "@babylonjs/core/Materials/shaderLanguage.js";
import type { UniformBuffer } from "@babylonjs/core/Materials/uniformBuffer.js";
import { CASTLE_SUN_MATCH, castleSunColor } from "./castleSun.js";

// info.diffuse is the light's colour × one number (its angle and fall-off): a light is the sun if it lies along the sun's,
// to within float rounding. With no sun to change, castleSunFrom is zero and nothing matches.
const MATCH_SQ = (CASTLE_SUN_MATCH * CASTLE_SUN_MATCH).toExponential(3);
const GLSL = `
vec3 computeCustomDiffuseLighting(lightingInfo info, vec3 diffuseBase, float shadow) {
  float k = dot(info.diffuse, castleSunFrom) / max(dot(castleSunFrom, castleSunFrom), 1e-6);
  vec3 off = info.diffuse - k * castleSunFrom;
  if (k > 0.0 && dot(off, off) <= ${MATCH_SQ} * k * k * dot(castleSunFrom, castleSunFrom)) return k * castleSunTo * shadow;
  return info.diffuse * shadow;
}
#ifdef SPECULARTERM
vec3 computeCustomSpecularLighting(lightingInfo info, vec3 specularBase, float shadow) { return info.specular * shadow; }
#endif
`;

class CastleSunPlugin extends MaterialPluginBase {
  static readonly NAME = "CastleSun";
  constructor(material: Material, private readonly sun: () => Color3 | null) {
    super(material, CastleSunPlugin.NAME, 130, { CUSTOMUSERLIGHTING: true }, true, true);
  }

  override getClassName(): string { return "CastleSunPlugin"; }

  override isCompatible(language: ShaderLanguage): boolean { return language === ShaderLanguage.GLSL; }

  override prepareDefines(defines: MaterialDefines): void { defines["CUSTOMUSERLIGHTING"] = true; }

  override getUniforms() {
    return {
      ubo: [{ name: "castleSunFrom", size: 3, type: "vec3" }, { name: "castleSunTo", size: 3, type: "vec3" }],
      fragment: "uniform vec3 castleSunFrom;\nuniform vec3 castleSunTo;",
    };
  }

  override bindForSubMesh(ubo: UniformBuffer): void {
    const from = this.sun();
    if (!from) { ubo.updateFloat3("castleSunFrom", 0, 0, 0); ubo.updateFloat3("castleSunTo", 0, 0, 0); return; }
    const to = castleSunColor(from);
    ubo.updateFloat3("castleSunFrom", from.r, from.g, from.b);
    ubo.updateFloat3("castleSunTo", to.r, to.g, to.b);
  }

  override getCustomCode(shaderType: string): Record<string, string> | null {
    return shaderType === "fragment" ? { CUSTOM_FRAGMENT_DEFINITIONS: GLSL } : null;
  }
}

/** Draws the sun on `material` in the castle's colour; `sun`: the sun's light colour this frame (null: none, or the
 * moon, or a sun it leaves as it is: castleSunFrom). */
export function castleSunIn(material: Material, sun: () => Color3 | null): void {
  if (!material.pluginManager?.getPlugin(CastleSunPlugin.NAME)) new CastleSunPlugin(material, sun);
}
