/**
 * fireMix.ts on every StandardMaterial: inside Babylon's light loop, each point light's diffuse (the map's fires and
 * lamps, the only point lights: sky.ts) goes into its own sum, not into diffuseBase, so the sun, moon, sky and ambient
 * are drawn exactly as before (air's soft cap and the castle's own sun included); the fire is added to the drawn colour
 * after, then put back into diffuseBase, as much of it as was drawn, for the plugins that read it later (grass glow,
 * crowns, wet ground, water).
 * Cel shaded things (TOON) keep the fire in their light, and Babylon's own line, whose light the toon step (plugin.ts)
 * redraws just before it: a copy taken here would be of the light before that, and undo the cel shading.
 * Nothing here changes at run time, so it never recompiles.
 * Registered for every material made after this module loads (airFog.ts imports it).
 */
import type { Material } from "@babylonjs/core/Materials/material.js";
import { MaterialPluginBase } from "@babylonjs/core/Materials/materialPluginBase.js";
import { RegisterMaterialPlugin } from "@babylonjs/core/Materials/materialPluginManager.js";
import { ShaderLanguage } from "@babylonjs/core/Materials/shaderLanguage.js";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { FIRE_MIX_GLSL } from "./fireMix.js";

/** Babylon's code each part hooks onto, after its includes are put in (a test checks they're still there). */
export const FIRE_HOOKS = {
  // Each light's colour, read once per light: its index says whether it's a point light.
  light: String.raw`vec4 diffuse(\d+)=([\w.]*vLightDiffuse[\w.]*);`,
  add: String.raw`diffuseBase\+=info\.diffuse\*shadow;`,
  addCustom: String.raw`diffuseBase\+=computeCustomDiffuseLighting\(info,diffuseBase,shadow\);`,
  drawn: String.raw`vec3 finalDiffuse=(clamp\([^;]*\))\*baseColor\.rgb;`,
} as const;

export const FIRE_FRAGMENT: Record<string, string> = {
  CUSTOM_FRAGMENT_DEFINITIONS: FIRE_MIX_GLSL,
  CUSTOM_FRAGMENT_MAIN_BEGIN: "vec3 fireBase=vec3(0.0);\nbool fireLamp=false;",
  [`!${FIRE_HOOKS.light}`]: `vec4 diffuse$1=$2;
#if defined(POINTLIGHT$1) && !defined(TOON)
fireLamp=true;
#else
fireLamp=false;
#endif
`,
  [`!${FIRE_HOOKS.add}`]: "if (fireLamp) fireBase+=info.diffuse*shadow; else diffuseBase+=info.diffuse*shadow;",
  [`!${FIRE_HOOKS.addCustom}`]:
    "if (fireLamp) fireBase+=computeCustomDiffuseLighting(info,diffuseBase,shadow); else diffuseBase+=computeCustomDiffuseLighting(info,diffuseBase,shadow);",
  [`!${FIRE_HOOKS.drawn}`]: `#ifdef TOON
vec3 finalDiffuse=$1*baseColor.rgb;
#else
vec3 fireSkyLight=$1;
vec3 finalDiffuse=fireSkyLight*baseColor.rgb;
if (fireBase.r > 0.0 || fireBase.g > 0.0 || fireBase.b > 0.0) {
  float fireShare;
  finalDiffuse = fireMix(fireSkyLight, fireBase * diffuseColor, baseColor.rgb, fireShare);
  diffuseBase += fireBase * fireShare;
}
#endif
`,
};

class FireMixPlugin extends MaterialPluginBase {
  constructor(material: Material) {
    super(material, "FireMix", 120, { PLUGIN_FIREMIX: true }, true, true);
  }

  override getClassName(): string { return "FireMixPlugin"; }

  override isCompatible(language: ShaderLanguage): boolean { return language === ShaderLanguage.GLSL; }

  override getCustomCode(shaderType: string): Record<string, string> | null {
    return shaderType === "fragment" ? FIRE_FRAGMENT : null;
  }
}

RegisterMaterialPlugin("FireMix", (material) => material instanceof StandardMaterial ? new FireMixPlugin(material) : null);
