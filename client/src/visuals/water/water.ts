import { VertexBuffer } from "@babylonjs/core/Buffers/buffer.js";
import { RawTexture } from "@babylonjs/core/Materials/Textures/rawTexture.js";
import { Texture } from "@babylonjs/core/Materials/Textures/texture.js";
import { Material } from "@babylonjs/core/Materials/material.js";
import { MaterialPluginBase } from "@babylonjs/core/Materials/materialPluginBase.js";
import { ShaderLanguage } from "@babylonjs/core/Materials/shaderLanguage.js";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import type { UniformBuffer } from "@babylonjs/core/Materials/uniformBuffer.js";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh.js";
import type { DirectionalLight } from "@babylonjs/core/Lights/directionalLight.js";
import { seededRandom } from "@infinite-tower/shared";
import { WATER_DEPTH_TILES } from "../../modes/overworld/water.js";
import { DETAIL_COLOUR, DETAIL_FRAGMENT_DEFINITIONS, DETAIL_NORMAL } from "./detail.js";
import { waterMirror } from "./mirror.js";
import { setWaterTier, WATER_TIERS, waterTier, type WaterTierName } from "./tiers.js";
import { MAX_WADERS, WADERS } from "./waders.js";

export interface WaterLook {
  body: Color3;
  /** How fast the bed fades from view, per tile of water the eye looks through. */
  murkPerTile: number;
  /** Mirrored share of the sky looking straight down; more toward the horizon (fresnel). */
  reflectivity: number;
  glint: Color3;
  rippleSlope: number;
  waveHeightTiles: number;
  foam: Color3;
  foamTiles: number;
  /** A bog's film: its colour and how much of the surface it covers (0 to 1). */
  scum?: { color: Color3; share: number };
  /** Per channel, how fast light fades per tile of water (red first in clear water); else from `murkPerTile`. */
  absorb?: Color3;
  /** The bed's colour, roughly, for what the water takes off it. */
  bed?: Color3;
  /** How much of the planar reflection shows where the tier has one, 0 to 1 (1 if left out). */
  mirror?: number;
}

export interface WaterPlace {
  /** The surface's height, which its planar reflection mirrors about. */
  levelY: number;
}

/** Per vertex: the current (tiles a second), how far the bank is and how deep the water (tiles). */
export interface WaterPoint { flowX: number; flowZ: number; shore: number; column: number }

// The texture is sampled twice, the second turned and at another scale, so its repeat never shows.
const RIPPLE = {
  px: 256, waves: 160, wavesAcross: { min: 4, max: 40 }, tiles: 7.3, turnedTiles: 4.7, turnRad: 1.1, turnedShare: 0.7,
  flowCycleSec: 1, stillCycleSec: 3,
};
// Each cell of still water gets a ring in a slot with this chance, at a random spot and time in it.
const RINGS = {
  cellTiles: 4, slotSec: 6, chance: 0.35, lifeSec: 2.4, reachTiles: 1.1, widthTiles: 0.5, crestsApartTiles: 0.2,
  slope: 3,
};
const GLINT_POWER = 220;
// Every period in the shader divides it, so the clock's wrap never shows.
const LOOP_SEC = 1200;

/** The overworld's water all lies at one height. */
const OVERWORLD: WaterPlace = { levelY: -WATER_DEPTH_TILES.surface };

export function waterMaterial(
  scene: Scene, name: string, look: WaterLook, place: WaterPlace = OVERWORLD,
): StandardMaterial {
  const m = new StandardMaterial(name, scene);
  m.diffuseColor = look.body;
  m.specularColor = look.glint;
  m.specularPower = GLINT_POWER;
  m.transparencyMode = Material.MATERIAL_ALPHABLEND;
  new WaterPlugin(m, look, place, rippleTexture(scene));
  return m;
}

export function setWater(mesh: Mesh, at: (x: number, z: number) => WaterPoint): void {
  const positions = mesh.getVerticesData(VertexBuffer.PositionKind)!, count = positions.length / 3;
  const flow = new Float32Array(count * 2), shore = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    const p = at(positions[i * 3]!, positions[i * 3 + 2]!);
    flow.set([p.flowX, p.flowZ], i * 2);
    shore.set([p.shore, p.column], i * 2);
  }
  mesh.setVerticesData("waterFlow", flow, false, 2);
  mesh.setVerticesData("waterShore", shore, false, 2);
}

const UNIFORMS = `uniform float waterTime;
uniform vec3 waterSky;
uniform vec4 waterLook;
uniform vec4 waterFoam;
uniform vec3 waterZenith;
uniform vec4 waterSun;
uniform vec3 waterSunColor;
uniform vec4 waterScum;
uniform vec3 waterScreen;
uniform vec4 waterTier;
uniform vec3 waterAbsorb;
uniform vec3 waterBed;`;

// waterLook: murk per tile, reflectivity, wave height, ripple slope. waterFoam: colour, width in tiles.
// The waves stand (they rise and fall in place), so still water never seems to drift.
const WAVE = `vec3 waterWave(vec2 p, float t) {
  const vec2 k1 = vec2(1.9, 1.2), k2 = vec2(-1.1, 2.6);
  float a1 = dot(k1, p), a2 = dot(k2, p), b1 = 0.6 * cos(t * 2.6179939), b2 = 0.4 * cos(t * 2.0943951);
  return vec3(b1 * sin(a1) + b2 * sin(a2), b1 * cos(a1) * k1 + b2 * cos(a2) * k2);
}
float waterCalm(float shore) { return clamp(shore * 2.0, 0.0, 1.0); }`;

const VERTEX = {
  CUSTOM_VERTEX_DEFINITIONS: `attribute vec2 waterFlow;
attribute vec2 waterShore;
varying vec2 vWaterFlow;
varying vec2 vWaterShore;
${WAVE}`,
  CUSTOM_VERTEX_UPDATE_WORLDPOS: `worldPos.y += waterLook.z * waterCalm(waterShore.x) * waterWave(worldPos.xz, waterTime).x;
vWaterFlow = waterFlow;
vWaterShore = waterShore;`,
};

// Two-phase flow mapping: each phase slides the ripples along the current and fades out as it jumps back, shifted
// (LOOP_SEC / cycle jumps make a whole shift). Dividing by the weights' length keeps the contrast from pulsing.
const [TURN_COS, TURN_SIN] = [Math.cos(RIPPLE.turnRad).toFixed(4), Math.sin(RIPPLE.turnRad).toFixed(4)];
const FRAGMENT = {
  CUSTOM_FRAGMENT_DEFINITIONS: `uniform sampler2D waterRipples;
${DETAIL_FRAGMENT_DEFINITIONS}
varying vec2 vWaterFlow;
varying vec2 vWaterShore;
${WAVE}
vec3 waterLayers(vec2 p, vec2 shift) {
  const mat2 turn = mat2(${TURN_COS}, ${TURN_SIN}, -${TURN_SIN}, ${TURN_COS});
  const float share = ${RIPPLE.turnedShare.toFixed(2)};
  vec4 a = texture2D(waterRipples, p / ${RIPPLE.tiles.toFixed(2)} + shift);
  vec4 b = texture2D(waterRipples, turn * p / ${RIPPLE.turnedTiles.toFixed(2)} - shift);
  return vec3(a.rg * 2.0 - 1.0 + (b.rg * 2.0 - 1.0) * turn * share, (a.b - 0.5 + (b.b - 0.5) * share) / (1.0 + share));
}
vec3 waterRipple(vec2 p, vec2 drift, float t) {
  float cycle = drift == vec2(0.0) ? ${RIPPLE.stillCycleSec.toFixed(2)} : ${RIPPLE.flowCycleSec.toFixed(2)};
  float c = t / cycle, a = fract(c), b = fract(c + 0.5), wa = 1.0 - abs(1.0 - 2.0 * a), wb = 1.0 - wa;
  const vec2 jump = vec2(0.25, 0.36);
  return (waterLayers(p - drift * a * cycle, floor(c) * jump) * wa
    + waterLayers(p - drift * b * cycle, floor(c + 0.5) * jump + 0.5) * wb) / sqrt(wa * wa + wb * wb);
}
vec4 waterHash(vec4 p) {
  p = fract(p * vec4(0.1031, 0.103, 0.0973, 0.1099));
  p += dot(p, p.wzxy + 33.33);
  return fract((p.xxyz + p.yzzw) * p.zywx);
}
// The slot wraps with the clock, so no ring is cut short. A ring shows only where the bank is at least half as far as
// its centre, so one centred on land shows little or nothing.
vec2 waterRingSlope(vec2 p, float t, float shore) {
  const float cell = ${RINGS.cellTiles.toFixed(2)}, slot = ${RINGS.slotSec.toFixed(2)}, life = ${RINGS.lifeSec.toFixed(2)};
  const float slots = ${(LOOP_SEC / RINGS.slotSec).toFixed(1)}, reach = ${RINGS.reachTiles.toFixed(2)};
  const float width = ${RINGS.widthTiles.toFixed(2)};
  vec2 slope = vec2(0.0), first = floor(p / cell - 0.5);
  for (int i = 0; i < 2; i++) {
    for (int j = 0; j < 2; j++) {
      vec2 at = first + vec2(float(i), float(j));
      float shifted = t + waterHash(vec4(at, 0.0, 1.0)).x * slot;
      vec4 h = waterHash(vec4(at, mod(floor(shifted / slot), slots), 2.0));
      vec2 away = p - (at + h.yz) * cell;
      float age = mod(shifted, slot) - h.w * (slot - life), d = length(away), behind = age * reach / life - d;
      if (h.x < ${RINGS.chance.toFixed(2)} && age > 0.0 && age < life && behind > 0.0 && behind < width) {
        float fade = 1.0 - age / life, crest = sin(behind * ${(2 * Math.PI / RINGS.crestsApartTiles).toFixed(4)});
        float strength = sin(behind / width * 3.1415927) * fade * smoothstep(0.5 * d, 0.5 * d + 0.15, shore);
        slope += away / max(d, 0.001) * strength * crest * ${RINGS.slope.toFixed(2)};
      }
    }
  }
  return slope;
}`,
  CUSTOM_FRAGMENT_BEFORE_LIGHTS: `float waterCalmHere = waterCalm(vWaterShore.x);
vec3 waterR = waterRipple(vPositionW.xz, vWaterFlow, waterTime);
vec2 waterSlope = waterR.xy * waterLook.w + waterLook.z * waterCalmHere * waterWave(vPositionW.xz, waterTime).yz;
if (vWaterFlow == vec2(0.0)) waterSlope += waterRingSlope(vPositionW.xz, waterTime, vWaterShore.x);
normalW = normalize(vec3(-waterSlope.x, 1.0, -waterSlope.y));
${DETAIL_NORMAL}`,
  CUSTOM_FRAGMENT_BEFORE_FOG: `float waterCos = clamp(dot(normalW, viewDirectionW), 0.0, 1.0);
float waterFresnel = waterLook.y + (1.0 - waterLook.y) * pow(1.0 - waterCos, 3.0);
vec3 waterUp = reflect(-viewDirectionW, normalW);
vec3 waterMirror = waterSky * mix(2.8, 0.7, clamp(waterUp.y, 0.0, 1.0));
float waterThrough = exp(-waterLook.x * vWaterShore.y / max(viewDirectionW.y, 0.2));
vec3 waterLit = finalDiffuse * (1.0 - waterThrough) * (1.0 - waterFresnel) + waterMirror * waterFresnel + finalSpecular;
float waterSeen = waterThrough * (1.0 - waterFresnel);
float waterFoamAt = waterFoam.a > 0.0
  ? (1.0 - smoothstep(0.4, 1.0, vWaterShore.x / waterFoam.a - waterR.z * 2.2)) * 0.4 : 0.0;
waterLit = mix(waterLit, waterFoam.rgb * clamp(diffuseBase, 0.0, 1.0), waterFoamAt);
waterSeen *= 1.0 - waterFoamAt;
color = vec4(waterLit / max(1.0 - waterSeen, 0.001), 1.0 - waterSeen);
${DETAIL_COLOUR}`,
};

const PLUGINS = new Set<WaterPlugin>();
const isWater = (m: AbstractMesh) => m.material?.pluginManager?.getPlugin("Water") instanceof WaterPlugin;

/** Switches every water's tier at once (the game's quality setting calls this). */
export function applyWaterTier(tier: WaterTierName = waterTier()): void {
  setWaterTier(tier);
  for (const p of PLUGINS) p.setTier(tier);
}

// Dev: `waterTier("low")` in the console, for before and after from one spot.
if (import.meta.env.DEV && typeof window !== "undefined") Object.assign(window, { waterTier: applyWaterTier });

class WaterPlugin extends MaterialPluginBase {
  private tier = WATER_TIERS[waterTier()];
  private sun: DirectionalLight | null = null;

  constructor(
    material: StandardMaterial, private readonly look: WaterLook, private readonly place: WaterPlace,
    private readonly ripples: Texture,
  ) {
    super(material, "Water", 200, undefined, true, true);
    PLUGINS.add(this);
    this.absorb = absorbOf(look);
  }

  private readonly absorb: [number, number, number];

  /** Uniforms and render sizes only: nothing recompiles, so it's safe mid-fight. */
  setTier(name: WaterTierName): void {
    this.tier = WATER_TIERS[name];
  }

  override getClassName(): string {
    return "WaterPlugin";
  }

  override isCompatible(language: ShaderLanguage): boolean {
    return language === ShaderLanguage.GLSL;
  }

  override isReadyForSubMesh(): boolean {
    return this.ripples.isReady();
  }

  override getUniforms() {
    return {
      ubo: [
        { name: "waterTime", size: 1, type: "float" }, { name: "waterSky", size: 3, type: "vec3" },
        { name: "waterLook", size: 4, type: "vec4" }, { name: "waterFoam", size: 4, type: "vec4" },
        { name: "waterZenith", size: 3, type: "vec3" }, { name: "waterSun", size: 4, type: "vec4" },
        { name: "waterSunColor", size: 3, type: "vec3" }, { name: "waterScum", size: 4, type: "vec4" },
        { name: "waterScreen", size: 3, type: "vec3" }, { name: "waterTier", size: 4, type: "vec4" },
        { name: "waterAbsorb", size: 3, type: "vec3" }, { name: "waterBed", size: 3, type: "vec3" },
        { name: "waterWaders", size: 4, type: "vec4", arraySize: MAX_WADERS },
      ],
      vertex: UNIFORMS,
      fragment: UNIFORMS,
    };
  }

  override getSamplers(samplers: string[]): void {
    samplers.push("waterRipples", "waterMirrorMap");
  }

  override getAttributes(attributes: string[]): void {
    attributes.push("waterFlow", "waterShore");
  }

  override bindForSubMesh(ubo: UniformBuffer, scene: Scene): void {
    const { look } = this, fog = scene.fogColor, engine = scene.getEngine();
    ubo.updateFloat("waterTime", (performance.now() / 1000) % LOOP_SEC);
    ubo.updateColor3("waterSky", fog);
    ubo.updateFloat4("waterLook", look.murkPerTile, look.reflectivity, look.waveHeightTiles, look.rippleSlope);
    ubo.updateFloat4("waterFoam", look.foam.r, look.foam.g, look.foam.b, look.foamTiles);
    ubo.setTexture("waterRipples", this.ripples);
    if (!this.tier.detail) {
      ubo.updateFloat4("waterTier", 0, 0, 0, 0);
      ubo.setTexture("waterMirrorMap", this.ripples);
      return;
    }
    ubo.updateFloat3("waterAbsorb", ...this.absorb);
    const bed = look.bed ?? BED;
    ubo.updateFloat3("waterBed", bed.r, bed.g, bed.b);
    // The sky overhead: deeper and bluer than the horizon's haze, as dark as it is at night.
    ubo.updateFloat3("waterZenith", fog.r * ZENITH.r, fog.g * ZENITH.g, fog.b * ZENITH.b);
    const sun = this.sun ??= scene.getLightByName("sky-body") as DirectionalLight | null;
    if (sun?.isEnabled()) {
      const d = sun.direction, c = sun.diffuse, k = sun.intensity;
      ubo.updateFloat4("waterSun", -d.x, -d.y, -d.z, 1);
      ubo.updateFloat3("waterSunColor", c.r * k * look.glint.r, c.g * k * look.glint.g, c.b * k * look.glint.b);
    } else {
      ubo.updateFloat4("waterSun", 0, 1, 0, 0);
    }
    const scum = look.scum;
    ubo.updateFloat4("waterScum", scum?.color.r ?? 0, scum?.color.g ?? 0, scum?.color.b ?? 0, scum?.share ?? 0);
    ubo.updateFloatArray("waterWaders", WADERS.data);
    let mirrorShare = 0;
    if (this.tier.mirrorScale > 0) {
      const mirror = waterMirror(scene, this.place.levelY, this.tier.mirrorScale, isWater);
      mirror.usedThisFrame = true;
      ubo.setTexture("waterMirrorMap", mirror.texture);
      mirrorShare = look.mirror ?? 1;
    } else {
      ubo.setTexture("waterMirrorMap", this.ripples);
    }
    ubo.updateFloat4("waterTier", 1, mirrorShare, 0, 0);
    ubo.updateFloat3("waterScreen", engine.getRenderWidth(), engine.getRenderHeight(), 0);
  }

  override getCustomCode(shaderType: string): Record<string, string> {
    return shaderType === "vertex" ? VERTEX : FRAGMENT;
  }

  override dispose(): void {
    PLUGINS.delete(this);
    this.ripples.dispose();
  }
}

const ZENITH = { r: 0.62, g: 0.8, b: 1.12 };
/** A guess at the bed's colour (the riverbed's sand and silt), for the light the water takes off it. */
const BED = new Color3(0.42, 0.37, 0.27);

/** Per tile of water looked through: the look's murk, spread so the colours its body lacks go first. */
function absorbOf(look: WaterLook): [number, number, number] {
  if (look.absorb) return [look.absorb.r, look.absorb.g, look.absorb.b];
  const { r, g, b } = look.body, top = Math.max(r, g, b, 1e-3);
  return [r, g, b].map((c) => look.murkPerTile * (0.35 + 0.9 * (1 - c / top))) as [number, number, number];
}

function rippleTexture(scene: Scene): Texture {
  const tex = RawTexture.CreateRGBATexture(ripplePixels ??= paintRipples(), RIPPLE.px, RIPPLE.px, scene, true, false,
    Texture.TRILINEAR_SAMPLINGMODE);
  tex.wrapU = tex.wrapV = Texture.WRAP_ADDRESSMODE;
  return tex;
}

let ripplePixels: Uint8Array | undefined;

// A sum of sines with whole wave numbers, so it tiles: rg its slope (scaled to fit), b its height. Each sine is split
// into a row's and a column's part (sin(a + b)), so there's no trig per texel.
function paintRipples(): Uint8Array {
  const { px, waves, wavesAcross: { min, max } } = RIPPLE, rand = seededRandom(17), tau = Math.PI * 2;
  const height = new Float32Array(px * px), slopeX = new Float32Array(px * px), slopeZ = new Float32Array(px * px);
  const sinA = new Float32Array(px), cosA = new Float32Array(px);
  for (let w = 0; w < waves; w++) {
    const turn = rand() * tau, across = min * (max / min) ** rand(), phase = rand() * tau;
    const m = Math.round(Math.cos(turn) * across), n = Math.round(Math.sin(turn) * across);
    const amp = Math.hypot(m, n) ** -1.4;
    for (let i = 0; i < px; i++) {
      sinA[i] = Math.sin(tau * m * i / px + phase);
      cosA[i] = Math.cos(tau * m * i / px + phase);
    }
    for (let j = 0; j < px; j++) {
      const sinB = Math.sin(tau * n * j / px), cosB = Math.cos(tau * n * j / px);
      for (let i = 0; i < px; i++) {
        const k = j * px + i, sin = sinA[i]! * cosB + cosA[i]! * sinB, cos = cosA[i]! * cosB - sinA[i]! * sinB;
        height[k]! += amp * sin;
        slopeX[k]! += amp * m * cos;
        slopeZ[k]! += amp * n * cos;
      }
    }
  }
  let maxSlope = 0, low = Infinity, high = -Infinity;
  for (let k = 0; k < px * px; k++) {
    maxSlope = Math.max(maxSlope, Math.abs(slopeX[k]!), Math.abs(slopeZ[k]!));
    low = Math.min(low, height[k]!);
    high = Math.max(high, height[k]!);
  }
  const data = new Uint8Array(px * px * 4);
  for (let k = 0; k < px * px; k++) {
    data[k * 4] = Math.round((slopeX[k]! / maxSlope * 0.5 + 0.5) * 255);
    data[k * 4 + 1] = Math.round((slopeZ[k]! / maxSlope * 0.5 + 0.5) * 255);
    data[k * 4 + 2] = Math.round(((height[k]! - low) / (high - low)) * 255);
    data[k * 4 + 3] = 255;
  }
  return data;
}
