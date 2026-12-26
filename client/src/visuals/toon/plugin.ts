import type { AbstractEngine } from "@babylonjs/core/Engines/abstractEngine.js";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight.js";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight.js";
import type { Material } from "@babylonjs/core/Materials/material.js";
import type { MaterialDefines } from "@babylonjs/core/Materials/materialDefines.js";
import { MaterialPluginBase } from "@babylonjs/core/Materials/materialPluginBase.js";
import type { UniformBuffer } from "@babylonjs/core/Materials/uniformBuffer.js";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { CAP, CAP_AT_GLSL, personCap, personMost } from "./cap.js";
import { DITHER_GLSL, DITHER_OUTLINE_GLSL } from "./dither.js";
import { FIGHTER_LIGHT, fighterGain, MIRROR, OUTLINE, TOON } from "./tone.js";

const f = (x: number) => x.toFixed(4);
const LUMA = "vec3(0.2126,0.7152,0.0722)";

// The bands as GLSL, from TOON's own numbers.
const BAND = `float toonBand(float t) {
  float b = ${f(TOON.levels[0])};
${TOON.thresholds.map((at, i) => `  b += ${f(TOON.levels[i + 1]! - TOON.levels[i]!)} * smoothstep(${f(at - TOON.softness)}, ${
  f(at + TOON.softness)}, t);`).join("\n")}
  return b;
}`;

// The lights' sum is redrawn as a flat band of its own colour, plus a rim on the edges seen side-on; a highlight is
// one flat spot. Both are shares of the scene's full light, so they hold in a sunny place and a grim one alike.
const RELIGHT = `#ifdef TOON
{
  float toonFull = max(toonLight.x, 1e-3);
  float toonL = dot(diffuseBase, ${LUMA});
  vec3 toonHue = toonL > 1e-4 ? diffuseBase / toonL : toonLight.yzw;
  // A fighter keeps only a tint of the light's hue (tone.ts' fighterLightHue); scenery (toonTint 1) all of it.
  if (toonTint < 1.0) {
    vec3 toonLean = toonHue - 1.0;
    float toonFar = max(max(abs(toonLean.r), abs(toonLean.g)), abs(toonLean.b));
    toonHue = 1.0 + toonLean * min(toonTint, ${f(FIGHTER_LIGHT.hueReach)} / max(toonFar, 1e-6));
  }
  float toonT = toonL / toonFull;
  float toonRim = smoothstep(${f(TOON.rimFrom)}, ${f(TOON.rimTo)}, 1.0 - max(dot(normalW, viewDirectionW), 0.0))
    * ${f(TOON.rimStrength)} * clamp(toonT * 2.0, 0.35, 1.0);
  // The shade side takes the palette's shadow hue (toonTone.rgb), fading out over the first band's edge.
  float toonLit = smoothstep(${f(TOON.thresholds[0] - TOON.softness)}, ${f(TOON.thresholds[0] + TOON.softness)}, toonT);
  diffuseBase = toonHue * toonFull * toonGain * (toonBand(toonT) * mix(toonTone.rgb, vec3(1.0), toonLit) + toonRim);
  // cap.ts: one scale from the fully lit colour, so a pale colour in full sun keeps its hue and bands, not flat white.
  vec3 toonPeak = toonHue * toonFull * toonGain * ${f(TOON.levels[TOON.levels.length - 1]!)} * diffuseColor * baseColor.rgb;
  float toonScale = toonCapScaleAt(max(max(toonPeak.r, toonPeak.g), toonPeak.b), toonCap.xy);
  diffuseBase *= toonScale;
#ifdef SPECULARTERM
  float toonS = dot(specularBase, ${LUMA});
  vec3 toonSHue = toonS > 1e-4 ? specularBase / toonS : vec3(1.0);
  specularBase = toonSHue * toonFull * toonGain
    * smoothstep(${f(TOON.specAt - TOON.specSoftness)}, ${f(TOON.specAt + TOON.specSoftness)}, toonS / toonFull) * toonScale;
#endif
}
#endif
vec3 finalDiffuse=`;

// Metal mirrors a sky over a ground (tone.ts' mirrorShare), toonTone.w of the way; the whole colour, glow too.
const MIRROR_GLSL = `#ifdef TOON
{
  float toonY = reflect(-viewDirectionW, normalW).y;
  float toonSky = ${f(MIRROR.ground)} + ${f(1 - MIRROR.ground)}
    * smoothstep(${f(-MIRROR.horizonSoftness)}, ${f(MIRROR.horizonSoftness)}, toonY);
  float toonGlint = smoothstep(${f(MIRROR.glintFrom - MIRROR.glintSoftness)}, ${f(MIRROR.glintFrom + MIRROR.glintSoftness)}, toonY)
    * (1.0 - smoothstep(${f(MIRROR.glintTo - MIRROR.glintSoftness)}, ${f(MIRROR.glintTo + MIRROR.glintSoftness)}, toonY));
  color.rgb *= 1.0 + (toonSky * (1.0 + ${f(MIRROR.glint)} * toonGlint) - 1.0) * toonTone.w;
  // A person's rim, fill and shine are held too, so nothing of theirs blooms (cap.ts' PERSON_CAP).
  if (toonCap.z > 0.0) color.rgb *= toonCapScaleAt(max(max(color.r, color.g), color.b), toonCap.yz);
}
#endif`;

/** The scene's full light: its sky light and its strongest direct light, straight on (a point light adds to it). */
const fullLight = new WeakMap<Scene, { frame: number; at: [number, number, number, number] }>();
function fullLightOf(scene: Scene): [number, number, number, number] {
  const kept = fullLight.get(scene), frame = scene.getFrameId();
  if (kept?.frame === frame) return kept.at;
  let sky = 0, direct = 0, r = 0, g = 0, b = 0;
  for (const light of scene.lights) {
    if (!light.isEnabled() || light.intensity <= 0) continue;
    const c = light.diffuse, l = (0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b) * light.intensity;
    if (light instanceof HemisphericLight) sky += l;
    else if (light instanceof DirectionalLight) direct = Math.max(direct, l);
    else continue;
    r += c.r * light.intensity;
    g += c.g * light.intensity;
    b += c.b * light.intensity;
  }
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b || 1;
  const at: [number, number, number, number] = [sky + direct, r / lum, g / lum, b / lum];
  fullLight.set(scene, { frame, at });
  return at;
}

/**
 * Cel shading on a StandardMaterial: banded light of the scene's own colour, a rim, and a flat highlight. `shade`: the
 * shade side's tint (tone.ts' shadeTint); `mirror`: how much it mirrors a sky over a ground (metal only).
 */
export class ToonPlugin extends MaterialPluginBase {
  static readonly NAME = "Toon";
  readonly shade = new Color3(1, 1, 1);
  mirror = 0;
  /** A fighter's: its light rolled off in bright sun (tone.ts' fighterGain) and only a tint of its hue
   * (fighterLightHue); scenery takes the light as it is. */
  fighter = false;
  /** A person's, or what they wear or hold: kept under the bloom however far noon opens the exposure (personCap). */
  person = false;

  constructor(material: Material) {
    super(material, ToonPlugin.NAME, 200, { TOON: false });
    this._enable(true);
  }

  override getClassName(): string { return "ToonPlugin"; }

  override prepareDefines(defines: MaterialDefines): void {
    defines["TOON"] = true;
  }

  override getUniforms() {
    return {
      ubo: [{ name: "toonLight", size: 4, type: "vec4" }, { name: "toonTone", size: 4, type: "vec4" },
        { name: "toonGain", size: 1, type: "float" }, { name: "toonTint", size: 1, type: "float" },
        { name: "toonCap", size: 3, type: "vec3" }],
      fragment: "#ifdef TOON\nuniform vec4 toonLight;\nuniform vec4 toonTone;\nuniform float toonGain;\nuniform float toonTint;\nuniform vec3 toonCap;\n#endif",
    };
  }

  override bindForSubMesh(ubo: UniformBuffer, scene: Scene): void {
    const [full, r, g, b] = fullLightOf(scene);
    ubo.updateFloat4("toonLight", full, r, g, b);
    ubo.updateFloat4("toonTone", this.shade.r, this.shade.g, this.shade.b, this.mirror);
    ubo.updateFloat("toonGain", this.fighter ? fighterGain(full) : 1);
    ubo.updateFloat("toonTint", this.fighter ? FIGHTER_LIGHT.hueShare : 1);
    const { exposure } = scene.imageProcessingConfiguration, cap = this.person ? personCap(exposure) : CAP;
    ubo.updateFloat3("toonCap", cap.knee, cap.ceiling, this.person ? personMost(exposure) : 0);
  }

  override getCustomCode(shaderType: string) {
    if (shaderType !== "fragment") return null;
    return {
      CUSTOM_FRAGMENT_DEFINITIONS: `#ifdef TOON\n${BAND}\n${CAP_AT_GLSL}\n#endif`,
      "!vec3 finalDiffuse=": RELIGHT,
      CUSTOM_FRAGMENT_BEFORE_FOG: MIRROR_GLSL,
      // Faded out of the view's way, it's drawn screen-door: whole pixels in a pattern, not see-through (dither.ts).
      CUSTOM_FRAGMENT_BEFORE_FRAGCOLOR: `#ifdef TOON\n${DITHER_GLSL}\n#endif`,
    };
  }
}

/** How wide the outline is drawn, in render pixels: before its depth thins it, and the least. */
export type OutlineWidth = (engine: AbstractEngine) => { widthPx: number; leastPx: number };

// Each vertex is pushed out along its normal as seen on screen, a set number of pixels whatever its depth: thinner
// from `fullUntilM` on, so a far foe isn't all line.
const PUSH = `#ifdef TOON_OUTLINE
#ifdef NORMAL
{
  vec4 outlineN = viewProjection * vec4(normalize(mat3(finalWorld) * normalUpdated), 0.0);
  vec2 outlineDir = outlineN.xy * outlineScreen.xy;
  float outlineLen = length(outlineDir);
  if (outlineLen > 1e-6) {
    float outlineDepth = clamp(${f(OUTLINE.fullUntilM)} / max(gl_Position.w, 1e-4), ${f(OUTLINE.farShare)}, 1.0);
    float outlinePx = max(outlineScreen.z * outlineDepth, outlineScreen.w);
    gl_Position.xy += outlineDir / outlineLen * outlinePx * 2.0 / outlineScreen.xy * gl_Position.w;
  }
}
#endif
#endif`;

/** The inverted hull's material: unlit, front faces culled, its vertices pushed out a few pixels on screen. */
export class OutlinePlugin extends MaterialPluginBase {
  static readonly NAME = "ToonOutline";

  constructor(material: Material, private readonly width: OutlineWidth) {
    super(material, OutlinePlugin.NAME, 200, { TOON_OUTLINE: false });
    this._enable(true);
  }

  override getClassName(): string { return "OutlinePlugin"; }

  override prepareDefinesBeforeAttributes(defines: MaterialDefines): void {
    // Unlit, the material wouldn't take normals; the push needs them.
    defines._needNormals = true;
  }

  override prepareDefines(defines: MaterialDefines): void {
    defines["TOON_OUTLINE"] = true;
  }

  override getUniforms() {
    return {
      ubo: [{ name: "outlineScreen", size: 4, type: "vec4" }],
      vertex: "#ifdef TOON_OUTLINE\nuniform vec4 outlineScreen;\n#endif",
    };
  }

  override bindForSubMesh(ubo: UniformBuffer, _scene: Scene, engine: AbstractEngine): void {
    const { widthPx, leastPx } = this.width(engine);
    ubo.updateFloat4("outlineScreen", engine.getRenderWidth(), engine.getRenderHeight(), widthPx, leastPx);
  }

  override getCustomCode(shaderType: string): Record<string, string> | null {
    // Its fighter's fade dithers the outline by the same pattern, so the two leave out the same pixels.
    return shaderType === "vertex" ? { CUSTOM_VERTEX_MAIN_END: PUSH }
      : { CUSTOM_FRAGMENT_BEFORE_FRAGCOLOR: `#ifdef TOON_OUTLINE\n${DITHER_OUTLINE_GLSL}\n#endif` };
  }
}
