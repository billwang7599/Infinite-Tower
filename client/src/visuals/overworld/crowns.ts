import { MaterialPluginBase } from "@babylonjs/core/Materials/materialPluginBase.js";
import { ShaderLanguage } from "@babylonjs/core/Materials/shaderLanguage.js";
import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import type { UniformBuffer } from "@babylonjs/core/Materials/uniformBuffer.js";
import { bladeFrame } from "./bladeMaterial.js";
import { lightOff } from "../post/lightOff.js";
import { WIND, WIND_GLSL } from "./wind.js";

/**
 * Tree crowns (the models' leaf and needle materials): depth, with the crown's underside and inside in shade and its
 * top catching the sky; sun shining through the edges when you look toward it; and a slow lean in the one wind, more
 * at the top. The lean is kept to a few centimetres: the shadow map doesn't see it, and a still shadow under a moving
 * crown must not show.
 */
export const CROWN = { leanM: 0.05, flutterM: 0.015, throughShare: 0.55, underShade: 0.32 };
/** Sunlight through the leaves, from behind (as Minecraft's shader packs do it): × the sun's light and the leaf's
 * colour, strongest within a cone round the sun and at the crown's thin rim, where a leaf has nothing behind it. */
const GLOW = { share: 0.85, sharpness: 6, rim: 0.6, wide: 0.15 };

/** Leaf and needle materials, by the name the models give them. */
export const isCrown = (materialName: string) => /(leaves|needles)$/.test(materialName);

const f = (x: number) => x.toFixed(4);
const UNIFORMS = "uniform float crownTime;\nuniform vec4 crownSun;\nuniform vec3 crownSunLight;";

const VERTEX = `{
  vec3 crownRoot = finalWorld[3].xyz;
  float crownUp = clamp((worldPos.y - crownRoot.y) * 0.5, 0.0, 1.0);
  vec2 crownWind = windAt(crownRoot.xz, crownTime);
  worldPos.xz += vec2(${f(WIND.dirX)}, ${f(WIND.dirZ)}) * crownWind.x * ${f(CROWN.leanM)} * crownUp;
  worldPos.xyz += vec3(sin(crownTime * 3.1 + worldPos.x * 2.3), 0.0, cos(crownTime * 2.7 + worldPos.z * 2.1))
    * ${f(CROWN.flutterM)} * crownUp * (0.5 + crownWind.x);
}`;

const SHADE = `{
  baseColor.rgb *= 1.0 - ${f(CROWN.underShade)} * smoothstep(0.2, -0.7, normalW.y);
}`;

const THROUGH = `{
  float crownEdge = 1.0 - abs(dot(normalW, viewDirectionW));
  float crownToward = pow(max(dot(-viewDirectionW, crownSun.xyz), 0.0), 3.0);
  color.rgb += baseColor.rgb * diffuseBase * ${f(CROWN.throughShare)} * crownToward * (0.35 + crownEdge);
  float crownBack = pow(max(dot(-viewDirectionW, crownSun.xyz), 0.0), ${f(GLOW.sharpness)});
  float crownThin = mix(1.0, crownEdge, ${f(GLOW.rim)}) * clamp(crownSun.y * 4.0 + 0.2, 0.0, 1.0);
  color.rgb += baseColor.rgb * crownSunLight * (crownBack + ${f(GLOW.wide)} * crownToward) * crownThin * ${f(GLOW.share)};
}`;

class CrownPlugin extends MaterialPluginBase {
  constructor(material: StandardMaterial) {
    super(material, "Crown", 215, { PLUGIN_CROWN: true }, true, true);
  }

  override getClassName(): string {
    return "CrownPlugin";
  }

  override isCompatible(language: ShaderLanguage): boolean {
    return language === ShaderLanguage.GLSL;
  }

  override getUniforms() {
    return {
      ubo: [{ name: "crownTime", size: 1, type: "float" }, { name: "crownSun", size: 4, type: "vec4" },
        { name: "crownSunLight", size: 3, type: "vec3" }],
      vertex: UNIFORMS,
      fragment: UNIFORMS,
    };
  }

  override bindForSubMesh(ubo: UniformBuffer): void {
    const s = bladeFrame.toSun;
    ubo.updateFloat("crownTime", bladeFrame.time);
    ubo.updateFloat4("crownSun", s[0], s[1], s[2], 0);
    const l = lightOff("leaves") ? [0, 0, 0] as const : bladeFrame.sunLight;
    ubo.updateFloat3("crownSunLight", l[0], l[1], l[2]);
  }

  override getCustomCode(shaderType: string): Record<string, string> | null {
    if (shaderType === "vertex") return { CUSTOM_VERTEX_DEFINITIONS: WIND_GLSL, CUSTOM_VERTEX_UPDATE_WORLDPOS: VERTEX };
    return { CUSTOM_FRAGMENT_UPDATE_DIFFUSE: SHADE, CUSTOM_FRAGMENT_BEFORE_FOG: THROUGH };
  }
}

const done = new WeakSet<StandardMaterial>();

/** Gives a crown material its depth, light and sway, once. */
export function crownIn(material: StandardMaterial): void {
  if (done.has(material) || !isCrown(material.name)) return;
  done.add(material);
  new CrownPlugin(material);
}
