import { MaterialPluginBase } from "@babylonjs/core/Materials/materialPluginBase.js";
import { ShaderLanguage } from "@babylonjs/core/Materials/shaderLanguage.js";
import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import type { UniformBuffer } from "@babylonjs/core/Materials/uniformBuffer.js";
import { PX_PER_TILE } from "../../gfx/grid.js";
import type { PropKind } from "./scenery.js";
import { WIND, WIND_GLSL, windTime } from "./wind.js";

interface Sway { tipPx: number; ratePerSec: number }

export const SWAY: Partial<Record<PropKind, Sway>> = {
  tallGrass: { tipPx: 1.5, ratePerSec: 1.6 },
  tuft: { tipPx: 1, ratePerSec: 1.9 },
  reeds: { tipPx: 2, ratePerSec: 1.3 },
  flowers: { tipPx: 1, ratePerSec: 1.7 },
  bush: { tipPx: 0.6, ratePerSec: 1.1 },
  tree: { tipPx: 1, ratePerSec: 0.7 },
  pine: { tipPx: 0.8, ratePerSec: 0.6 },
};

const UNIFORMS = "uniform float swayTime;\nuniform vec4 swayLook;";

// swayLook: picture height (tiles), tip travel (tiles), rate. Plants lean with the one wind (wind.ts), so a gust
// crossing a field moves its flowers, reeds and trees together; a quick flutter of their own rides on top, its phase
// from where each plant stands. The tip goes along the wind on the ground, plus the flutter across the picture.
const VERTEX = {
  CUSTOM_VERTEX_DEFINITIONS: WIND_GLSL,
  CUSTOM_VERTEX_UPDATE_WORLDPOS: `{
  vec2 swayAt = finalWorld[3].xz;
  vec2 swayWind = windAt(swayAt, swayTime);
  float swayPhase = swayTime * swayLook.z + dot(swayAt, vec2(0.35, 0.21));
  float swayUp = clamp(position.y / swayLook.x, 0.0, 1.0);
  vec3 swayAcross = normalize(finalWorld[0].xyz);
  worldPos.xz += vec2(${WIND.dirX.toFixed(3)}, ${WIND.dirZ.toFixed(3)}) * (swayWind.x - ${WIND.calm.toFixed(3)}) * 1.6 * swayLook.y * swayUp;
  worldPos.xyz += swayAcross * (0.6 * sin(swayPhase) + 0.5 * swayWind.y) * swayLook.y * swayUp;
}`,
};

class SwayPlugin extends MaterialPluginBase {
  constructor(material: StandardMaterial, private readonly heightTiles: number, private readonly sway: Sway) {
    super(material, "Sway", 200, { PLUGIN_SWAY: true }, true, true);
  }

  override getClassName(): string {
    return "SwayPlugin";
  }

  override isCompatible(language: ShaderLanguage): boolean {
    return language === ShaderLanguage.GLSL;
  }

  override getUniforms() {
    return {
      ubo: [{ name: "swayTime", size: 1, type: "float" }, { name: "swayLook", size: 4, type: "vec4" }],
      vertex: UNIFORMS,
    };
  }

  override bindForSubMesh(ubo: UniformBuffer): void {
    ubo.updateFloat("swayTime", windTime(performance.now()));
    ubo.updateFloat4("swayLook", this.heightTiles, this.sway.tipPx / PX_PER_TILE, this.sway.ratePerSec, 0);
  }

  override getCustomCode(shaderType: string): Record<string, string> | null {
    return shaderType === "vertex" ? VERTEX : null;
  }
}

export function swayIn(material: StandardMaterial, kind: PropKind, heightTiles: number): void {
  const sway = SWAY[kind];
  if (sway) new SwayPlugin(material, heightTiles, sway);
}
