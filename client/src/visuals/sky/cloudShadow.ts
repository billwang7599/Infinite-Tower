/**
 * Clouds' shadows sliding over the ground: one material plugin on every lit material (terrain, buildings, props,
 * fighters), and the same sum on the CPU for the unlit sprites the sky tints (coverAt). The shadow is the cover map
 * where the sun's ray through a point meets the cloud layer, so each shadow lies under its own cloud.
 */
import { MaterialPluginBase } from "@babylonjs/core/Materials/materialPluginBase.js";
import { Material } from "@babylonjs/core/Materials/material.js";
import type { MaterialDefines } from "@babylonjs/core/Materials/materialDefines.js";
import { ShaderLanguage } from "@babylonjs/core/Materials/shaderLanguage.js";
import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import type { Texture } from "@babylonjs/core/Materials/Textures/texture.js";
import type { UniformBuffer } from "@babylonjs/core/Materials/uniformBuffer.js";
import { Vector2, Vector4 } from "@babylonjs/core/Maths/math.vector.js";
import type { Vec3 } from "@infinite-tower/shared";
import { CLOUD_MAP_M, COVER_GLSL } from "./cloudField.js";
import { COVER_MAP, coverMapPixels } from "./clouds.js";
import { sampleTiling } from "./noise.js";

/** The sun no lower than this (a sine) for the shadows' slant, so a low sun's shadows don't race off. */
const MIN_SUN_HEIGHT = 0.3;
/** The shadow's place in the layer: a little above its floor. */
const LAYER_SHARE = 0.3;

/** What every plugin reads, updated once a frame by the sky. `sun`: slant x, z, strength, then `scale`: × the ground's
 * coordinates, so the overworld's small tiles see clouds' shadows pass in patches, not one cloud wider than the view. */
export interface CloudShadowState {
  map: Texture;
  shape: Vector4;
  drift: Vector2;
  sun: Vector4;
}

export function cloudShadowState(map: Texture): CloudShadowState {
  return { map, shape: new Vector4(0, 200, 200, 0), drift: new Vector2(), sun: new Vector4() };
}

/** The sun's slant and the shadow's strength for this frame. */
export function aimShadows(state: CloudShadowState, toLight: Vec3, strength: number, scale: number): void {
  const y = Math.max(toLight.y, MIN_SUN_HEIGHT);
  state.sun.set(toLight.x / y, toLight.z / y, strength, scale);
}

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** As COVER_GLSL: the cloud cover over a spot of the world, 0..1. */
export function coverAt(x: number, z: number, shape: Vector4, drift: Vector2): number {
  const px = coverMapPixels(), size = COVER_MAP.px;
  const u = x / CLOUD_MAP_M + drift.x, v = z / CLOUD_MAP_M + drift.y;
  const n = sampleTiling(px, size, u, v) * 0.68 + sampleTiling(px, size, u * 2.71 + 0.37, v * 2.71 + 0.61) * 0.32;
  const thr = 0.8 + (0.2 - 0.8) * shape.x;
  return smoothstep(thr, thr + 0.2, n);
}

/** How much light reaches a spot through the clouds: × a sprite's tint. */
export function cloudShadeAt(state: CloudShadowState, at: Vec3): number {
  const { shape, sun } = state;
  if (sun.z <= 0) return 1;
  const lift = shape.y + shape.z * LAYER_SHARE - at.y;
  return 1 - sun.z * coverAt(at.x * sun.w + sun.x * lift, at.z * sun.w + sun.y * lift, shape, state.drift);
}

// Only for when uniform buffers are off (Babylon turns them off for Chrome on macOS alone); with them on, Babylon
// declares just the ubo list and drops these, so the sampler is declared with the code instead.
const UNIFORMS = `uniform vec4 cloudShadowShape;\nuniform vec4 cloudShadowSun;\nuniform vec2 cloudShadowDrift;`;

const FRAGMENT = {
  CUSTOM_FRAGMENT_DEFINITIONS: `uniform sampler2D cloudShadowMap;\n${COVER_GLSL}`,
  CUSTOM_FRAGMENT_BEFORE_FOG: `#ifdef CLOUDSHADOW
if (cloudShadowSun.z > 0.0) {
  vec2 csAt = vPositionW.xz * cloudShadowSun.w + cloudShadowSun.xy
    * (cloudShadowShape.y + cloudShadowShape.z * ${LAYER_SHARE.toFixed(2)} - vPositionW.y);
  color.rgb *= 1.0 - cloudShadowSun.z * cloudCover(csAt, cloudShadowMap, cloudShadowShape, cloudShadowDrift);
}
#endif`,
};

class CloudShadowPlugin extends MaterialPluginBase {
  constructor(material: StandardMaterial, private readonly state: CloudShadowState) {
    super(material, "CloudShadow", 250, { CLOUDSHADOW: false }, true, true);
  }

  override getClassName(): string {
    return "CloudShadowPlugin";
  }

  override isCompatible(language: ShaderLanguage): boolean {
    return language === ShaderLanguage.GLSL;
  }

  override isReadyForSubMesh(): boolean {
    return this.state.map.isReady();
  }

  // Read when the material compiles: an unlit one is a sprite (tinted on the CPU), an effect or a marker.
  override prepareDefines(defines: MaterialDefines): void {
    defines["CLOUDSHADOW"] = !(this._material as StandardMaterial).disableLighting;
  }

  override getUniforms() {
    return {
      ubo: [
        { name: "cloudShadowShape", size: 4, type: "vec4" }, { name: "cloudShadowSun", size: 4, type: "vec4" },
        { name: "cloudShadowDrift", size: 2, type: "vec2" },
      ],
      fragment: UNIFORMS,
    };
  }

  override getSamplers(samplers: string[]): void {
    samplers.push("cloudShadowMap");
  }

  override bindForSubMesh(ubo: UniformBuffer): void {
    const { shape, sun, drift, map } = this.state;
    ubo.updateVector4("cloudShadowShape", shape);
    ubo.updateVector4("cloudShadowSun", sun);
    ubo.updateFloat2("cloudShadowDrift", drift.x, drift.y);
    ubo.setTexture("cloudShadowMap", map);
  }

  override getCustomCode(shaderType: string): Record<string, string> | null {
    return shaderType === "fragment" ? FRAGMENT : null;
  }
}

const shadowed = new WeakSet<StandardMaterial>();

/** Best when the material is new, before it first compiles, so no shader is built twice. */
export function shadeWithClouds(material: StandardMaterial, state: CloudShadowState): void {
  if (shadowed.has(material)) return;
  shadowed.add(material);
  new CloudShadowPlugin(material, state);
  // One made before the sky (an atlas built at load) has compiled already: build it again once, now, not mid-fight.
  material.markAsDirty(Material.AllDirtyFlag);
}
