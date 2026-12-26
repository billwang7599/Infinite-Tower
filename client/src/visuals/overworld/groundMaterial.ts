import { LOOMSEND_GROUND } from "../regions/loomsend/nature.js";
import { MERE_GROUND } from "../regions/mere/nature.js";
import { MOOR_GROUND } from "../regions/moor/nature.js";
import { ORCHARD_GROUND } from "../regions/orchard/nature.js";
import { MaterialPluginBase } from "@babylonjs/core/Materials/materialPluginBase.js";
import { ShaderLanguage } from "@babylonjs/core/Materials/shaderLanguage.js";
import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import type { UniformBuffer } from "@babylonjs/core/Materials/uniformBuffer.js";
import type { Theme } from "@infinite-tower/shared";
import { bladeFrame } from "./bladeMaterial.js";
import { bumpUnder } from "./groundBump.js";
import { LAND_NOISE_GLSL } from "./landNoise.js";
import { TUFT_HEIGHT } from "./tuftShade.js";

/**
 * The ground's surface, on top of its painted picture: soft colour patches over the land (the grass blades share them),
 * slight bumps that catch the sun (the picture's own light and dark read as raised and sunk, joints and pebbles
 * included, plus a gentle roll of the land), and, where a place is wet, damp hollows that darken and take a sheen.
 */
export interface GroundLook {
  /** How much the picture's light and dark tilt the surface. */
  pictureBump: number;
  /** How much the land's gentle roll tilts it. */
  rollBump: number;
  /** Colour patches: brightness swing either way. */
  patch: number;
  /** Share of the ground lying damp (0 none). */
  wet: number;
}

export const GROUND_LOOKS: Record<Theme, GroundLook> = {
  "grass-field": { pictureBump: 1.6, rollBump: 0.25, patch: 0.09, wet: 0 },
  kingdom: { pictureBump: 1.4, rollBump: 0.12, patch: 0.06, wet: 0 },
  mistwood: { pictureBump: 1.6, rollBump: 0.3, patch: 0.1, wet: 0.75 },
  quarry: { pictureBump: 2, rollBump: 0.2, patch: 0.07, wet: 0 },
  orchard: ORCHARD_GROUND,
  mere: MERE_GROUND,
  moor: MOOR_GROUND,
  loomsend: LOOMSEND_GROUND,
};

/**
 * The grass's shadows on the ground (tuftShade.ts keeps its height in the picture's alpha): a few looks toward the sun,
 * each at the height its ray has there. `reach`: the longest slant, tiles along per tile up, so a low sun's stay on the
 * lawn beside their tuft. `dark`: the most taken off, per channel.
 */
const TUFT_SHADOW = { heights: [0.05, 0.12, 0.21, 0.34, 0.52], reach: 2.4, dark: [0.27, 0.22, 0.13] } as const;

/** Sunk this deep (tiles), overworld ground has lost all its bump; the water's surface is lower still. */
const SUNK_FLAT_TILES = 0.06;

const UNIFORMS = "uniform vec4 groundLook;\nuniform vec4 groundTexel;\nuniform vec4 groundSun;\nuniform vec4 groundWetBox;\nuniform vec4 groundWetCorners;\nuniform vec4 groundFrame;";

const DEFS = `${LAND_NOISE_GLSL}
float groundWet;
// How tall the grass stands at a spot of the picture, tiles; nothing past its edge.
float groundTuft(vec2 uv) {
  vec2 inside = step(vec2(0.0), uv) * step(uv, vec2(1.0));
  return (1.0 - texture2D(diffuseSampler, uv).a) * ${(TUFT_HEIGHT.tiles * 255 / TUFT_HEIGHT.alpha).toFixed(4)} * inside.x * inside.y;
}
float groundLuma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }`;

// The picture's brightness as height, sampled a texel over each way; the land's roll from the same noise as the patches.
const SURFACE = `#ifdef DIFFUSE
{
  vec2 gUV = vDiffuseUV + uvOffset;
  float gC = groundLuma(baseColor.rgb);
  float gR = groundLuma(texture2D(diffuseSampler, gUV + vec2(groundTexel.x, 0.0)).rgb);
  float gU = groundLuma(texture2D(diffuseSampler, gUV + vec2(0.0, groundTexel.y)).rgb);
  // The spot on the map, whichever way and at whatever size this scene shows it (bladeMaterial.ts's LandFrame).
  vec2 gXZ = groundFrame.zw + vec2(dot(vPositionW.xz, groundFrame.xy), dot(vPositionW.xz, vec2(-groundFrame.y, groundFrame.x)));
  float gPerUnit = length(groundFrame.xy);
  vec2 gTurn = groundFrame.xy / gPerUnit;
  float gN = landNoise(gXZ * 1.1), gNX = landNoise((gXZ + vec2(0.08, 0.0)) * 1.1), gNZ = landNoise((gXZ + vec2(0.0, 0.08)) * 1.1);
  // Sunk ground (a bank into water) lies flat: its paint turns from land to bed there, and as bump that step caught the
  // moon along a far bank as a pale line.
  float gFlat = groundSun.w * smoothstep(0.0, ${SUNK_FLAT_TILES.toFixed(3)}, -vPositionW.y * gPerUnit);
  vec2 gSlope = (vec2(gR - gC, gU - gC) * groundLook.x + vec2(gNX - gN, gNZ - gN) * groundLook.y * 12.0) * (1.0 - gFlat);
  normalW = normalize(vec3(-dot(gSlope, vec2(gTurn.x, -gTurn.y)), 1.0, -dot(gSlope, gTurn.yx)));
  baseColor.rgb *= 1.0 + groundLook.z * (2.0 * landPatch(gXZ) - 1.0);
  // The damp share, blended over the chunk from its corners (groundWet.ts), so it fades across a border.
  vec2 gWetT = clamp((gXZ - groundWetBox.xy) * groundWetBox.zw, 0.0, 1.0);
  float gWetShare = mix(mix(groundWetCorners.x, groundWetCorners.y, gWetT.x), mix(groundWetCorners.z, groundWetCorners.w, gWetT.x), gWetT.y);
  groundWet = gWetShare * smoothstep(0.5, 0.72, landNoise(gXZ * 0.23 + 5.0)) * (1.0 - smoothstep(0.55, 0.8, gC));
  baseColor.rgb *= 1.0 - 0.3 * groundWet;
  // Only on the overworld's chunks, which have a rect.
  if (groundWetBox.z > 0.0 && groundSun.y > 0.02) {
    vec2 gSlant = vec2(dot(groundSun.xz, gTurn), dot(groundSun.xz, vec2(-gTurn.y, gTurn.x))) / groundSun.y;
    gSlant *= min(1.0, ${TUFT_SHADOW.reach.toFixed(2)} / max(length(gSlant), 0.001));
    vec2 gToSun = gSlant * groundWetBox.zw;
    float gShade = 0.0;
${TUFT_SHADOW.heights.map((h) => `    gShade = max(gShade, smoothstep(0.0, 0.14, groundTuft(gUV + gToSun * ${h.toFixed(3)}) - ${h.toFixed(3)}));`).join("\n")}
    baseColor.rgb *= 1.0 - gShade * smoothstep(0.02, 0.2, groundSun.y) * vec3(${TUFT_SHADOW.dark.join(", ")});
  }
}
#else
groundWet = 0.0;
#endif`;

// Damp ground mirrors a little sky toward the horizon, and a glint where it faces the sun; both only as lit as it is.
const SHEEN = `{
  vec3 gR = reflect(-viewDirectionW, normalW);
  float gFresnel = pow(1.0 - max(dot(viewDirectionW, normalW), 0.0), 3.0);
  float gGlint = pow(max(dot(gR, groundSun.xyz), 0.0), 48.0);
  color.rgb += groundWet * diffuseBase * (vec3(0.03, 0.04, 0.05) + 0.1 * gFresnel + 0.35 * gGlint);
}`;

class GroundPlugin extends MaterialPluginBase {
  constructor(
    material: StandardMaterial, private readonly look: GroundLook, private readonly texelUV: number,
    private readonly flatSunk: boolean, private readonly wet: WetSpread | null,
  ) {
    super(material, "Ground", 205, { PLUGIN_GROUND: true }, true, true);
  }

  override getClassName(): string {
    return "GroundPlugin";
  }

  override isCompatible(language: ShaderLanguage): boolean {
    return language === ShaderLanguage.GLSL;
  }

  override getUniforms() {
    return {
      ubo: [
        { name: "groundLook", size: 4, type: "vec4" }, { name: "groundTexel", size: 4, type: "vec4" },
        { name: "groundSun", size: 4, type: "vec4" }, { name: "groundWetBox", size: 4, type: "vec4" },
        { name: "groundWetCorners", size: 4, type: "vec4" }, { name: "groundFrame", size: 4, type: "vec4" },
      ],
      fragment: UNIFORMS,
    };
  }

  override bindForSubMesh(ubo: UniformBuffer): void {
    const { pictureBump, rollBump, patch, wet } = this.look, s = bladeFrame.toSun;
    // Only the overworld's ground: an arena's floor keeps its own.
    const bump = this.flatSunk ? bumpUnder(s[1]) : 1;
    ubo.updateFloat4("groundLook", pictureBump * bump, rollBump * bump, patch, wet);
    ubo.updateFloat4("groundTexel", this.texelUV, this.texelUV, 0, 0);
    ubo.updateFloat4("groundSun", s[0], s[1], s[2], this.flatSunk ? 1 : 0);
    const { cos, sin, x, z } = bladeFrame.land;
    ubo.updateFloat4("groundFrame", cos, sin, x, z);
    const w = this.wet;
    if (w) {
      ubo.updateFloat4("groundWetBox", w.rect.x, w.rect.z, 1 / w.rect.w, 1 / w.rect.h);
      ubo.updateFloat4("groundWetCorners", w.corners[0], w.corners[1], w.corners[2], w.corners[3]);
    } else {
      ubo.updateFloat4("groundWetBox", 0, 0, 0, 0);
      ubo.updateFloat4("groundWetCorners", wet, wet, wet, wet);
    }
  }

  override getCustomCode(shaderType: string): Record<string, string> | null {
    if (shaderType !== "fragment") return null;
    return { CUSTOM_FRAGMENT_DEFINITIONS: DEFS, CUSTOM_FRAGMENT_UPDATE_DIFFUSE: SURFACE, CUSTOM_FRAGMENT_BEFORE_FOG: SHEEN };
  }
}

/** A chunk's damp share at its corners (groundWet.ts's order) over its rect, in world tiles. */
export interface WetSpread { rect: { x: number; z: number; w: number; h: number }; corners: readonly [number, number, number, number] }

/**
 * `texelUV`: one texel of the ground's picture, in its UVs. `flatSunk`: ground sunk below 0 (a bank) lies flat. `wet`:
 * the damp share blended over the ground from its corners; without it, the look's own share all over.
 */
export function groundIn(
  material: StandardMaterial, look: GroundLook, texelUV: number, flatSunk = false, wet: WetSpread | null = null,
): void {
  new GroundPlugin(material, look, texelUV, flatSunk, wet);
}
