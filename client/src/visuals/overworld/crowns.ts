import { MaterialPluginBase } from "@babylonjs/core/Materials/materialPluginBase.js";
import { ShaderLanguage } from "@babylonjs/core/Materials/shaderLanguage.js";
import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import type { UniformBuffer } from "@babylonjs/core/Materials/uniformBuffer.js";
import { bladeFrame } from "./bladeMaterial.js";
import { lightOff } from "../post/lightOff.js";

/**
 * The light on the arenas' bushes, ferns and reeds (the trees have their own: trees/treePlugin.ts): their undersides
 * in shade, a lit side and a cool one, and sun shining through the edges when you look toward it. Their one material
 * paints whole models by their vertices' colours, so what's leaf is told by its green; they stand still, as their
 * shadows do.
 */
const UNDER_SHADE = 0.32;
/** Sunlight through the leaves, from behind (as Minecraft's shader packs do it): × the sun's light and the leaf's
 * colour, within a cone round the sun mostly at the thin rim (`through`: the little its thick middle lets by), so the
 * middle stays dark against the light. */
const GLOW = { share: 0.24, sharpness: 4, rim: 1.3, through: 0.3 };
/**
 * The crown's two sides. The scene's lights together pass the lit colour's clamp over most of a crown, so it drew one
 * even green; this shapes it again by the way it faces the sun: lit sides warm toward the sun's own colour, the side
 * turned away deep and cool (what the sun's colour lacks). `sunFull`: the sun's light at which it shows in full; a
 * dimmer moon shapes it less. `whole`: how far each lobe turns with the crown as a whole, so the crown has one lit side
 * and not one per lobe. `against`: how much of the shade is given back looking into the sun. `dapple`: soft blotches of leaf shade, on the lit side most.
 */
const SIDES = { shade: 0.78, lit: 1.16, warm: 0.45, cool: 0.8, sunFull: 1.4, least: 0.5, dapple: 0.4, whole: 0.9, against: 0.32 };

const f = (x: number) => x.toFixed(4);
const UNIFORMS = "uniform vec4 crownSun;\nuniform vec3 crownSunLight;";

const VERTEX = `vCrownAt = worldPos.xyz;
vCrownFrom = worldPos.xz - finalWorld[3].xz;`;

const SHADE = `float crownHere = smoothstep(0.02, 0.1, baseColor.g - max(baseColor.r, baseColor.b));
{
  baseColor.rgb *= 1.0 - crownHere * ${f(UNDER_SHADE)} * smoothstep(0.2, -0.7, normalW.y);
}`;

const DEFS = `varying vec3 vCrownAt;
varying vec2 vCrownFrom;
// Soft blotches a hand or two across, 0 to 1: sums of bent sines, so no texture and no cells.
float crownDapple(vec3 p) {
  vec3 q = p * 2.6 + 0.9 * sin(p.zxy * 1.9);
  float a = sin(q.x + 1.3 * sin(q.y)) * sin(q.z + 1.1 * sin(q.x * 0.7)) + 0.6 * sin(q.y * 1.7 + q.z) * sin(q.x * 1.9 - q.y);
  return smoothstep(-0.55, 0.75, a);
}`;

const THROUGH = `{
  float crownLight = max(crownSunLight.r, max(crownSunLight.g, crownSunLight.b));
  vec3 crownWarm = crownSunLight / max(crownLight, 0.0001);
  vec3 crownN = normalize(normalW + vec3(vCrownFrom.x, 0.0, vCrownFrom.y) * (${f(SIDES.whole)} * (1.0 - smoothstep(3.0, 6.0, length(vCrownFrom))) / max(length(vCrownFrom), 0.7)));
  float crownFacing = dot(crownN, crownSun.xyz);
  float crownBack = pow(max(dot(-viewDirectionW, crownSun.xyz), 0.0), ${f(GLOW.sharpness)});
  float crownSide = smoothstep(-0.4, 0.95, crownFacing);
  float crownLeaf = crownDapple(vCrownAt);
  // Lit sides are broken by leaf shade; the shaded side keeps a few paler leaves.
  crownSide = clamp(crownSide - ${f(SIDES.dapple)} * (1.0 - crownLeaf) + ${f(SIDES.dapple * 0.35)} * crownLeaf, 0.0, 1.0);
  vec3 crownCool = 1.0 / mix(vec3(1.0), max(crownWarm, vec3(0.35)), ${f(SIDES.cool)});
  crownCool /= max(crownCool.r, max(crownCool.g, crownCool.b));
  vec3 crownTone = mix((${f(SIDES.shade)} + ${f(SIDES.against)} * crownBack) * crownCool, ${f(SIDES.lit)} * mix(vec3(1.0), crownWarm, ${f(SIDES.warm)}), crownSide);
  float crownShown = mix(${f(SIDES.least)}, 1.0, clamp(crownLight / ${f(SIDES.sunFull)}, 0.0, 1.0)) * step(0.0001, crownLight);
  color.rgb *= mix(vec3(1.0), crownTone, crownShown * crownHere);
  float crownEdge = 1.0 - abs(dot(normalW, viewDirectionW));
  // Most at the crown's top edge: every lobe has a thin rim, and lit all alike they drew as rings.
  float crownThin = (pow(crownEdge, ${f(GLOW.rim)}) * smoothstep(0.0, 0.8, crownN.y) + ${f(GLOW.through)}) * (0.6 + 0.4 * crownLeaf) * clamp(crownSun.y * 4.0 + 0.2, 0.0, 1.0);
  color.rgb += baseColor.rgb * crownSunLight * crownBack * crownThin * crownHere * ${f(GLOW.share)};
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
      ubo: [{ name: "crownSun", size: 4, type: "vec4" },
        { name: "crownSunLight", size: 3, type: "vec3" }],
      vertex: UNIFORMS,
      fragment: UNIFORMS,
    };
  }

  override bindForSubMesh(ubo: UniformBuffer): void {
    const s = bladeFrame.toSun;
    ubo.updateFloat4("crownSun", s[0], s[1], s[2], 0);
    const l = lightOff("leaves") ? [0, 0, 0] as const : bladeFrame.sunLight;
    ubo.updateFloat3("crownSunLight", l[0], l[1], l[2]);
  }

  override getCustomCode(shaderType: string): Record<string, string> | null {
    if (shaderType === "vertex") return { CUSTOM_VERTEX_DEFINITIONS: `varying vec3 vCrownAt;\nvarying vec2 vCrownFrom;`, CUSTOM_VERTEX_UPDATE_WORLDPOS: VERTEX };
    return { CUSTOM_FRAGMENT_DEFINITIONS: DEFS, CUSTOM_FRAGMENT_UPDATE_DIFFUSE: SHADE, CUSTOM_FRAGMENT_BEFORE_FOG: THROUGH };
  }
}

const done = new WeakSet<StandardMaterial>();

/** Gives an arena plant's material its light, once. */
export function crownInPaint(material: StandardMaterial): void {
  if (done.has(material)) return;
  done.add(material);
  new CrownPlugin(material);
}
