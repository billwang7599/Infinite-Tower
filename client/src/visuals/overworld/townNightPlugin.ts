/**
 * The town's paint by moonlight (townNight.ts), as a plugin on the houses' material: the colour read from the atlas is
 * pulled toward its own grey, and a little darker, by this frame's share of the night, before any light falls on it.
 */
import type { Light } from "@babylonjs/core/Lights/light.js";
import type { Material } from "@babylonjs/core/Materials/material.js";
import type { MaterialDefines } from "@babylonjs/core/Materials/materialDefines.js";
import { MaterialPluginBase } from "@babylonjs/core/Materials/materialPluginBase.js";
import { ShaderLanguage } from "@babylonjs/core/Materials/shaderLanguage.js";
import type { UniformBuffer } from "@babylonjs/core/Materials/uniformBuffer.js";
import { TOWN_NIGHT, townNightOf } from "./townNight.js";

const GLSL = `
{
  float grey = dot(baseColor.rgb, vec3(0.299, 0.587, 0.114));
  baseColor.rgb = mix(baseColor.rgb, vec3(grey), townNight * ${TOWN_NIGHT.mute.toFixed(3)}) * (1.0 - townNight * ${TOWN_NIGHT.darken.toFixed(3)});
}
`;

/** The night's share (townNight.ts) from the sky's sun-or-moon light as it is this frame. */
export function townNightOfLight(body: Light | null): number {
  const sun = (body?.metadata as { sun?: boolean } | undefined)?.sun !== false;
  return body ? townNightOf({ sun, intensity: body.intensity }) : 0;
}

class TownNightPlugin extends MaterialPluginBase {
  static readonly NAME = "TownNight";
  constructor(material: Material, private readonly body: () => Light | null) {
    super(material, TownNightPlugin.NAME, 140, { TOWNNIGHT: true }, true, true);
  }

  override getClassName(): string { return "TownNightPlugin"; }

  override isCompatible(language: ShaderLanguage): boolean { return language === ShaderLanguage.GLSL; }

  override prepareDefines(defines: MaterialDefines): void { defines["TOWNNIGHT"] = true; }

  override getUniforms() {
    return { ubo: [{ name: "townNight", size: 1, type: "float" }], fragment: "uniform float townNight;" };
  }

  override bindForSubMesh(ubo: UniformBuffer): void {
    ubo.updateFloat("townNight", townNightOfLight(this.body()));
  }

  override getCustomCode(shaderType: string): Record<string, string> | null {
    return shaderType === "fragment" ? { CUSTOM_FRAGMENT_UPDATE_DIFFUSE: GLSL } : null;
  }
}

/** Mutes `material`'s paint by moonlight; `body`: the sky's sun-or-moon light. */
export function townNightIn(material: Material, body: () => Light | null): void {
  if (!material.pluginManager?.getPlugin(TownNightPlugin.NAME)) new TownNightPlugin(material, body);
}
