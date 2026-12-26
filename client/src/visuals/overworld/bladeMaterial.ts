import type { DirectionalLight } from "@babylonjs/core/Lights/directionalLight.js";
import { MaterialPluginBase } from "@babylonjs/core/Materials/materialPluginBase.js";
import { ShaderLanguage } from "@babylonjs/core/Materials/shaderLanguage.js";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import type { UniformBuffer } from "@babylonjs/core/Materials/uniformBuffer.js";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import { Matrix } from "@babylonjs/core/Maths/math.vector.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { BladeLook } from "../regions/blades.js";
import { LAND_NOISE_GLSL } from "./landNoise.js";
import { WIND, WIND_GLSL, windTime } from "./wind.js";

/** Walkers bending the grass: at most this many, nearest first. */
export const MAX_PUSHERS = 8;
/** A walker's grass bends within this many tiles of their feet. */
export const PUSH_RADIUS_TILES = 0.55;
/** Light through the blades, as a share of the light on them: soft all round, strong looking toward the sun. */
const GLOW = { wrap: 0.2, toward: 2.4, sharpness: 4 };
/** A blade's own light, foot to tip: the foot stands in its tuft's shade
 * (a lawn's thin tufts let more light in, or from above each reads as a dark speck), the tip in the sun, warmed by its colour. */
const STEM = { foot: { short: 0.96, tall: 0.4 }, tip: 1.28, from: 0, to: 0.7, warm: 0.35 };

/**
 * How a scene's ground lies on the map: map spot = (x, z) + the scene's spot turned and shrunk by (`cos`, `sin`), which
 * hold tiles a unit too. The overworld's scene is the map; a fight's shows a piece of it turned and in metres.
 */
export interface LandFrame { cos: number; sin: number; x: number; z: number }
export const AS_IT_LIES: LandFrame = { cos: 1, sin: 0, x: 0, z: 0 };

/**
 * What every blade material reads each frame: the wind's clock, the eye (and how far blades reach), the way to the sun
 * and the walkers. Set once a frame by whatever draws the land; the materials only copy it into their uniforms.
 */
export const bladeFrame = {
  time: 0,
  eye: [0, 0, 0] as [number, number, number],
  fadeTiles: 30,
  toSun: [0, 1, 0] as [number, number, number],
  /** The sun's (or moon's) light: its colour × intensity. */
  sunLight: [0, 0, 0] as [number, number, number],
  /** Columns of two 4x4s: x, z, radius, unused per walker; a radius of 0 is nobody. */
  pushA: Matrix.Zero(),
  pushB: Matrix.Zero(),
  land: AS_IT_LIES,
};

const PUSH_A = new Float32Array(16), PUSH_B = new Float32Array(16);

/** `feet`: x, z pairs, nearest first. */
export function setBladeFrame(scene: Scene, eye: { x: number; y: number; z: number }, fadeTiles: number, feet: readonly number[], land = AS_IT_LIES): void {
  bladeFrame.land = land;
  bladeFrame.time = windTime(performance.now());
  bladeFrame.eye[0] = eye.x;
  bladeFrame.eye[1] = eye.y;
  bladeFrame.eye[2] = eye.z;
  bladeFrame.fadeTiles = fadeTiles;
  const body = scene.getLightByName("sky-body") as DirectionalLight | null;
  if (body) {
    const d = body.direction, n = Math.hypot(d.x, d.y, d.z) || 1;
    bladeFrame.toSun[0] = -d.x / n;
    bladeFrame.toSun[1] = -d.y / n;
    bladeFrame.toSun[2] = -d.z / n;
    const on = body.isEnabled() ? body.intensity : 0;
    bladeFrame.sunLight[0] = body.diffuse.r * on;
    bladeFrame.sunLight[1] = body.diffuse.g * on;
    bladeFrame.sunLight[2] = body.diffuse.b * on;
  }
  const a = PUSH_A, b = PUSH_B;
  for (let i = 0; i < MAX_PUSHERS; i++) {
    const into = i < 4 ? a : b, at = (i % 4) * 4, has = 2 * i + 1 < feet.length;
    into[at] = has ? feet[2 * i]! : 0;
    into[at + 1] = has ? feet[2 * i + 1]! : 0;
    into[at + 2] = has ? PUSH_RADIUS_TILES : 0;
    into[at + 3] = 0;
  }
  Matrix.FromArrayToRef(a, 0, bladeFrame.pushA);
  Matrix.FromArrayToRef(b, 0, bladeFrame.pushB);
}

const f = (x: number) => x.toFixed(4);

const UNIFORMS = `uniform float bladeTime;
uniform vec4 bladeEye;
uniform vec4 bladeSun;
uniform vec4 bladeSunLight;
uniform vec4 bladeRoot;
uniform vec4 bladeTip;
uniform vec4 bladePatch;
uniform mat4 bladePushA;
uniform mat4 bladePushB;`;

const VERTEX_DEFS = `varying float vBladeH;
varying float vBladePatch;
${LAND_NOISE_GLSL}
${WIND_GLSL}`;

// The blade bends by the square of its height, so its foot stays put; a walker parts it and presses it down; far off it
// shrinks into the ground before its chunk stops drawing it.
const BEND = `{
  vec3 bladeFoot = finalWorld[3].xyz;
  float bladeH = clamp(position.y, 0.0, 1.0);
  vBladeH = bladeH;
  vBladePatch = landPatch(bladeFoot.xz);
  float bladeReach = length(finalWorld[1].xyz);
  float bladeBend = bladeH * bladeH;
  vec2 bladeWind = windAt(bladeFoot.xz, bladeTime);
  vec2 bladeDir = vec2(${f(WIND.dirX)}, ${f(WIND.dirZ)});
  vec2 bladeOff = (bladeDir * bladeWind.x + vec2(-bladeDir.y, bladeDir.x) * bladeWind.y * ${f(WIND.flutterShare * 2)})
    * bladeReach * 0.42 * bladeBend;
  vec2 bladePush = vec2(0.0);
  float bladePress = 0.0;
  for (int i = 0; i < 4; i++) {
    for (int k = 0; k < 2; k++) {
      vec4 p = k == 0 ? bladePushA[i] : bladePushB[i];
      vec2 d = bladeFoot.xz - p.xy;
      float dist = length(d);
      float near = (1.0 - smoothstep(p.z * 0.3, p.z, dist)) * step(0.001, p.z);
      bladePush += d / max(dist, 0.001) * near;
      bladePress = max(bladePress, near);
    }
  }
  bladeOff += bladePush * bladeReach * 0.7 * bladeBend;
  float bladeSide = length(bladeOff);
  worldPos.xz += bladeOff;
  worldPos.y -= bladeSide * bladeSide / max(bladeReach, 0.001) * 0.5 + bladePress * 0.45 * bladeReach * bladeH;
  worldPos.y = max(worldPos.y, bladeFoot.y + 0.01 * bladeH);
  float bladeFade = 1.0 - smoothstep(bladeEye.w * 0.7, bladeEye.w, distance(bladeFoot, bladeEye.xyz));
  worldPos.y = bladeFoot.y + (worldPos.y - bladeFoot.y) * bladeFade;
}`;

// Root to tip, the tip shifting toward the patch colour where the land's patches run dark; the foot shaded as if by
// the turf around it.
const COLOUR = `{
  vec3 bladeTipNow = mix(bladeTip.rgb, bladePatch.rgb, smoothstep(0.3, 0.7, vBladePatch));
  vec3 bladeCol = mix(bladeRoot.rgb, bladeTipNow, smoothstep(0.0, 1.0, vBladeH));
  bladeCol *= mix(bladeSunLight.w, ${f(STEM.tip)}, smoothstep(${f(STEM.from)}, ${f(STEM.to)}, vBladeH)) * mix(0.9, 1.08, vBladePatch);
  baseColor.rgb = bladeCol;
}`;

// Light through the blades: a share of the light falling on them (so none in shadow or at night), strongest looking
// toward the sun, and more toward the tips, where blades are thinnest.
const GLOW_GLSL = `{
  vec3 bladeView = normalize(vPositionW - bladeEye.xyz);
  float bladeThrough = pow(max(dot(bladeView, bladeSun.xyz), 0.0), ${f(GLOW.sharpness)});
  color.rgb += baseColor.rgb * diffuseBase * (${f(GLOW.wrap)} + ${f(GLOW.toward)} * bladeThrough) * vBladeH * vBladeH;
  float bladeSunTop = max(bladeSunLight.r, max(bladeSunLight.g, bladeSunLight.b));
  color.rgb *= mix(vec3(1.0), bladeSunLight.rgb / max(bladeSunTop, 0.0001), ${f(STEM.warm)} * vBladeH * step(0.0001, bladeSunTop));
}`;

class BladePlugin extends MaterialPluginBase {
  private readonly root: Color3;
  private readonly tip: Color3;
  private readonly patch: Color3;

  constructor(material: StandardMaterial, private readonly look: BladeLook) {
    super(material, "Blades", 210, { PLUGIN_BLADES: true }, true, true);
    this.root = Color3.FromHexString(look.root);
    this.tip = Color3.FromHexString(look.tip);
    this.patch = Color3.FromHexString(look.patch);
  }

  override getClassName(): string {
    return "BladePlugin";
  }

  override isCompatible(language: ShaderLanguage): boolean {
    return language === ShaderLanguage.GLSL;
  }

  override getUniforms() {
    return {
      ubo: [
        { name: "bladeTime", size: 1, type: "float" }, { name: "bladeEye", size: 4, type: "vec4" },
        { name: "bladeSun", size: 4, type: "vec4" }, { name: "bladeSunLight", size: 4, type: "vec4" }, { name: "bladeRoot", size: 4, type: "vec4" },
        { name: "bladeTip", size: 4, type: "vec4" }, { name: "bladePatch", size: 4, type: "vec4" },
        { name: "bladePushA", size: 16, type: "mat4" }, { name: "bladePushB", size: 16, type: "mat4" },
      ],
      vertex: UNIFORMS,
      fragment: UNIFORMS,
    };
  }

  override bindForSubMesh(ubo: UniformBuffer): void {
    const { eye, toSun, sunLight } = bladeFrame;
    ubo.updateFloat("bladeTime", bladeFrame.time);
    ubo.updateFloat4("bladeEye", eye[0], eye[1], eye[2], bladeFrame.fadeTiles);
    ubo.updateFloat4("bladeSun", toSun[0], toSun[1], toSun[2], 1);
    ubo.updateFloat4("bladeSunLight", sunLight[0], sunLight[1], sunLight[2], this.look.tall ? STEM.foot.tall : STEM.foot.short);
    ubo.updateFloat4("bladeRoot", this.root.r, this.root.g, this.root.b, 1);
    ubo.updateFloat4("bladeTip", this.tip.r, this.tip.g, this.tip.b, 1);
    ubo.updateFloat4("bladePatch", this.patch.r, this.patch.g, this.patch.b, 1);
    ubo.updateMatrix("bladePushA", bladeFrame.pushA);
    ubo.updateMatrix("bladePushB", bladeFrame.pushB);
  }

  override getCustomCode(shaderType: string): Record<string, string> | null {
    if (shaderType === "vertex") return { CUSTOM_VERTEX_DEFINITIONS: VERTEX_DEFS, CUSTOM_VERTEX_UPDATE_WORLDPOS: BEND };
    return {
      CUSTOM_FRAGMENT_DEFINITIONS: "varying float vBladeH;\nvarying float vBladePatch;",
      CUSTOM_FRAGMENT_UPDATE_DIFFUSE: COLOUR,
      CUSTOM_FRAGMENT_BEFORE_FOG: GLOW_GLSL,
    };
  }
}

const made = new WeakMap<Scene, Map<BladeLook, StandardMaterial>>();

/** The one material for a blade look in a scene, made the first time it's asked for. */
export function bladeMaterial(scene: Scene, look: BladeLook): StandardMaterial {
  let byLook = made.get(scene);
  if (!byLook) made.set(scene, byLook = new Map());
  let m = byLook.get(look);
  if (m) return m;
  m = new StandardMaterial(`blades-${look.root}-${look.heightTiles}`, scene);
  m.backFaceCulling = false;
  m.specularColor = Color3.Black();
  m.diffuseColor = Color3.White();
  new BladePlugin(m, look);
  byLook.set(look, m);
  return m;
}
