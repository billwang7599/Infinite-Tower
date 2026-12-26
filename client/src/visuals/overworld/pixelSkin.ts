import { MaterialPluginBase } from "@babylonjs/core/Materials/materialPluginBase.js";
import { ShaderLanguage } from "@babylonjs/core/Materials/shaderLanguage.js";
import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { PX_PER_TILE } from "../../gfx/grid.js";
import { pixelSkinOf, type PixelSkin } from "./pixelSkinLook.js";

/**
 * The overworld's models (trees, rocks, the forge) wear the ground's pixels: each face is cut into texels the ground's
 * size, fixed in the world and projected along the face's main axis, as a block game's are, each texel a tone of the
 * part's own colour. Leaves clump, bark runs in grain up the trunk, stone is blotched. Only tones, never light: the
 * light and shade stay the scene's. The texels come from where the vertex stood before the wind moved it, so a swaying
 * crown carries its pixels with it instead of crawling through them.
 */
const f = (x: number) => x.toFixed(4);

const VERTEX_DEFS = "varying vec3 vSkinPos;\nvarying vec3 vSkinNormal;";
const VERTEX = `vSkinPos = worldPos.xyz;\nvSkinNormal = normalize(mat3(finalWorld) * normalUpdated);`;

function fragmentDefs(): string {
  return `varying vec3 vSkinPos;
varying vec3 vSkinNormal;
float skinHash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }`;
}

function fragment(skin: PixelSkin): string {
  // The face's own plane: the two world axes across it, picked by its normal's largest part.
  return `{
  vec3 sN = abs(vSkinNormal);
  vec3 sCell = floor(vSkinPos * ${f(PX_PER_TILE)} + 0.0001);
  vec2 sUV = sN.y >= sN.x && sN.y >= sN.z ? sCell.xz : (sN.x >= sN.z ? sCell.zy : sCell.xy);
  float sAxis = sN.y >= sN.x && sN.y >= sN.z ? 1.0 : (sN.x >= sN.z ? 2.0 : 3.0);
  // Grain stretches texels up the trunk; clumps are a coarser cell under the fine one.
  vec2 sFine = vec2(sUV.x, floor(sUV.y / ${f(skin.grain)}));
  float sClump = skinHash(vec3(floor(sUV / ${f(skin.clump)}), sAxis + 7.0));
  float sDot = skinHash(vec3(sFine, sAxis));
  float sTone = mix(sDot, sClump, ${f(skin.clumpShare)});
  float sStep = sTone < 0.28 ? -1.0 : (sTone > 0.78 ? 1.0 : 0.0);
  float sSpeck = skinHash(vec3(sFine + 31.0, sAxis)) < ${f(skin.speck)} ? -1.6 : 0.0;
  baseColor.rgb *= 1.0 + ${f(skin.depth)} * (sStep + sSpeck);
}`;
}

class PixelSkinPlugin extends MaterialPluginBase {
  constructor(material: StandardMaterial) {
    // Before the crown's sway (215), so the texels are taken where the vertex stood.
    super(material, "PixelSkin", 205, { PLUGIN_PIXELSKIN: true }, true, true);
  }

  override getClassName(): string {
    return "PixelSkinPlugin";
  }

  override isCompatible(language: ShaderLanguage): boolean {
    return language === ShaderLanguage.GLSL;
  }

  override getCustomCode(shaderType: string): Record<string, string> | null {
    if (shaderType === "vertex") return { CUSTOM_VERTEX_DEFINITIONS: VERTEX_DEFS, CUSTOM_VERTEX_UPDATE_WORLDPOS: VERTEX };
    // By the material's name, not a field: Babylon asks for the code inside super(), before a field could be set.
    const skin = pixelSkinOf(this._material.name);
    return skin && { CUSTOM_FRAGMENT_DEFINITIONS: fragmentDefs(), CUSTOM_FRAGMENT_UPDATE_DIFFUSE: fragment(skin) };
  }
}

const done = new WeakSet<StandardMaterial>();

/** Gives an overworld model's material its pixels, once; glows and unknown parts stay plain. */
export function pixelSkinIn(material: StandardMaterial): void {
  if (done.has(material) || material.disableLighting) return;
  if (!pixelSkinOf(material.name)) return;
  done.add(material);
  new PixelSkinPlugin(material);
}
