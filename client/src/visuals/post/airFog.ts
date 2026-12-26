/**
 * The air on every StandardMaterial: a ground-hugging height fog, lit by the sky and glowing toward the sun (or moon)
 * through scatter.ts's phase, worked out per pixel from where the pixel is, so it needs no depth pass. Registered for
 * every material made after this module loads (both scenes import it before they make any). Each scene sets its air
 * through `setAir`; at strength 0 (the low tier, or no air set) a material draws exactly as before, and changing the
 * tier only changes uniforms, so it never recompiles a shader mid-fight.
 */
import type { Material } from "@babylonjs/core/Materials/material.js";
import { MaterialPluginBase } from "@babylonjs/core/Materials/materialPluginBase.js";
import { RegisterMaterialPlugin } from "@babylonjs/core/Materials/materialPluginManager.js";
import { ShaderLanguage } from "@babylonjs/core/Materials/shaderLanguage.js";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import type { UniformBuffer } from "@babylonjs/core/Materials/uniformBuffer.js";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import type { Scene } from "@babylonjs/core/scene.js";
import "../sky/fireMixPlugin.js";
import { CAP_GLSL } from "../toon/cap.js";
import { LIGHT_CEIL_GLSL } from "./lightCeil.js";
import { PHASE } from "./scatter.js";

/** One scene's air this frame. */
export interface AirState {
  /** 0: off (the game as before); 1: full. */
  strength: number;
  eye: Vector3;
  toLight: Vector3;
  /** The sun's or moon's light, × its intensity. */
  light: Color3;
  haze: Color3;
  density: number;
  falloffM: number;
  baseY: number;
  sunGain: number;
  /** How much of what the fog hides it dims. */
  dim: number;
  /** No air this near the eye, so a foe in reach stays crisp. */
  clearM: number;
  /** The shafts' extra over the evenly lit air, and how far they reach, m; 0 without them. */
  beams: number;
  beamsReachM: number;
}

export const airState = (): AirState => ({
  strength: 0, eye: new Vector3(), toLight: new Vector3(0, 1, 0), light: new Color3(), haze: new Color3(),
  density: 0, falloffM: 1, baseY: 0, sunGain: 0, dim: 0, clearM: 0, beams: 0, beamsReachM: 0,
});

const airs = new WeakMap<Scene, AirState>();

export function setAir(scene: Scene, air: AirState): void {
  airs.set(scene, air);
}

/** The scene's air this frame, for the sky dome to meet the far ground in (sky/domeShader.ts). */
export const airOf = (scene: Scene): AirState | undefined => airs.get(scene);

const f = (n: number) => n.toFixed(4);

/** The most the sun lights the air. */
const SUN_GLOW_MOST = 0.5;

/** × the sunlight shining through leaves. */
const THROUGH_LEAVES = 0.3;

/** GLSL shared with the shaft pass (atmosphereShader.ts), so both see the same air. */
export const AIR_GLSL = `
float airHg(float mu, float g) {
  float d = 1.0 + g * g - 2.0 * g * mu;
  return (1.0 - g * g) / (12.5663706 * d * sqrt(d));
}
float airPhase(float mu) {
  return ${f(PHASE.forwardShare)} * airHg(mu, ${f(PHASE.forward)}) + ${f(1 - PHASE.forwardShare)} * airHg(mu, ${f(PHASE.wide)});
}
${LIGHT_CEIL_GLSL}
// The sun's (or moon's) light in the air, toward the eye: stopped short of white with its hue kept, so looking into a
// low sun the haze is gold and a foe before it still stands out.
vec3 airSun(vec3 light, float mu, float gain) {
  return lightCeil(light * airPhase(mu) * gain) * ${f(SUN_GLOW_MOST)};
}
// scatter.ts heightFogDepth: the fog's optical depth from height y0 along dirY over dist.
float airDepth(vec4 air, float y0, float dirY, float dist) {
  float start = air.x * exp(-(y0 - air.z) / air.y);
  float k = dirY / air.y;
  return abs(k * dist) < 1e-5 ? start * dist : start * (1.0 - exp(-k * dist)) / k;
}`;

const UNIFORMS = `uniform vec4 airEye;
uniform vec4 airToLight;
uniform vec3 airLight;
uniform vec3 airHaze;
uniform vec4 airParams;
uniform float airClear;`;

// airEye.w: strength; airToLight.w: dim; airParams: density, falloff, base height, sun gain.
const FRAGMENT = {
  CUSTOM_FRAGMENT_DEFINITIONS: `${AIR_GLSL}
#ifdef TOON
vec3 airCap(vec3 light, vec3 colour) { return lightCeil(light); }
#else
${CAP_GLSL}
vec3 airCap(vec3 light, vec3 colour) {
  light = lightCeil(light);
  vec3 lit = light * colour;
  return light * toonCapScale(max(max(lit.r, lit.g), lit.b));
}
#endif`,
  // Every light first stops at 1 with its hue kept (lightCeil.ts). Then, for scenery in full sun, the toon plugin's soft cap (toon/cap.ts), per pixel, so a pale stone keeps its colour and
  // doesn't bloom instead of every channel clipping to white (fighters are capped by the toon plugin). Every tier: Low
  // had the same white-out.
  "!diffuseBase\\*diffuseColor\\+": "airCap(diffuseBase, diffuseColor * baseColor.rgb)*diffuseColor+",
  CUSTOM_FRAGMENT_BEFORE_FOG: `
#ifdef PLUGIN_CROWN
// What shines through a plant's leaves (overworld/crowns.ts) adds the sun's whole light: held here, or a wood before a
// low sun glowed neon instead of standing dark in the haze.
color.rgb = finalDiffuse + lightCeil(max(color.rgb - finalDiffuse, 0.0)) * ${f(THROUGH_LEAVES)};
#endif
#ifdef PLUGIN_BLADES
// Grass before a low sun shines gold (overworld/bladeMaterial.ts), short of the bloom that made every tuft a lamp.
color.rgb = lightCeil(color.rgb);
#endif
#ifdef FOG
if (airEye.w > 0.0) {
  vec3 airRay = vPositionW - airEye.xyz;
  float airDist = length(airRay);
  vec3 airDir = airRay / max(airDist, 1e-4);
  float airKeep = exp(-airDepth(airParams, airEye.y + airDir.y * airClear, airDir.y, max(airDist - airClear, 0.0)));
  vec3 airGlow = airSun(airLight, dot(airDir, airToLight.xyz), airParams.w) + airHaze;
  color.rgb = color.rgb * mix(1.0, airKeep, airToLight.w * airEye.w) + airGlow * (1.0 - airKeep) * airEye.w;
}
#endif
`,
};

class AirPlugin extends MaterialPluginBase {
  constructor(material: Material) {
    super(material, "Air", 300, { PLUGIN_AIR: true }, true, true);
  }

  override getClassName(): string {
    return "AirPlugin";
  }

  override isCompatible(language: ShaderLanguage): boolean {
    return language === ShaderLanguage.GLSL;
  }

  override getUniforms() {
    return {
      ubo: [
        { name: "airEye", size: 4, type: "vec4" }, { name: "airToLight", size: 4, type: "vec4" },
        { name: "airLight", size: 3, type: "vec3" }, { name: "airHaze", size: 3, type: "vec3" },
        { name: "airParams", size: 4, type: "vec4" }, { name: "airClear", size: 1, type: "float" },
      ],
      fragment: UNIFORMS,
    };
  }

  override bindForSubMesh(ubo: UniformBuffer, scene: Scene): void {
    const air = airs.get(scene);
    const strength = air?.strength ?? 0;
    if (!air || strength <= 0) {
      ubo.updateFloat4("airEye", 0, 0, 0, 0);
      return;
    }
    ubo.updateFloat4("airEye", air.eye.x, air.eye.y, air.eye.z, strength);
    ubo.updateFloat4("airToLight", air.toLight.x, air.toLight.y, air.toLight.z, air.dim);
    ubo.updateColor3("airLight", air.light);
    ubo.updateColor3("airHaze", air.haze);
    ubo.updateFloat4("airParams", air.density, air.falloffM, air.baseY, air.sunGain);
    ubo.updateFloat("airClear", air.clearM);
  }

  override getCustomCode(shaderType: string): Record<string, string> | null {
    return shaderType === "fragment" ? FRAGMENT : null;
  }
}

RegisterMaterialPlugin("Air", (material) => material instanceof StandardMaterial ? new AirPlugin(material) : null);
