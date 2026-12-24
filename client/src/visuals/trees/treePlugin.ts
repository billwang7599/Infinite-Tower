import type { Material } from "@babylonjs/core/Materials/material.js";
import type { MaterialDefines } from "@babylonjs/core/Materials/materialDefines.js";
import { MaterialPluginBase } from "@babylonjs/core/Materials/materialPluginBase.js";
import { ShaderLanguage } from "@babylonjs/core/Materials/shaderLanguage.js";
import type { UniformBuffer } from "@babylonjs/core/Materials/uniformBuffer.js";
import { bladeFrame } from "../overworld/bladeMaterial.js";
import { lightOff } from "../post/lightOff.js";
import type { Span } from "./detail.js";
import { BARK_LIGHT, DEPTH_ONLY, FADE, FAR_NORMAL, FAR_VERTEX, leafEdge, LEAF_LIGHT, LEAF_SHADOW, SHADE_AT, TINT, UNIFORMS, VERTEX, VERTEX_DEFS } from "./treeShader.js";

export type TreePart = "bark" | "leaves" | "far";

/** What a material draws: the overworld's trees, their share of its depth pass, or a fight's. */
export type TreeUse = "land" | "depth" | "arena";

/** Each cut-out picture's edge, by its size in pixels. */
const CUT = { leaves: leafEdge(2048, 1024), far: leafEdge(2048, 512) };

/** Leaves this near the eye are gone: set by whoever draws the trees. */
export const clearSpace = { tiles: 0 };

/** The trees' own share of a bark or leaf material's shader (treeShader.ts). `span`: where it's drawn now. */
class TreePlugin extends MaterialPluginBase {
  constructor(material: Material, private readonly part: TreePart, private readonly span: () => Span, private readonly use: TreeUse) {
    super(material, "Tree", 215, { TREE: true, TREE_LEAVES: part === "leaves", TREE_FAR: part === "far", TREE_BARK: part === "bark", TREE_DEPTH: use === "depth", TREE_ARENA: use === "arena" }, true, true);
  }

  override getClassName(): string { return "TreePlugin"; }

  override isCompatible(language: ShaderLanguage): boolean { return language === ShaderLanguage.GLSL; }

  // Its own defines even when it isn't the last plugin added (materialPlugins.test.ts).
  override prepareDefines(defines: MaterialDefines): void {
    defines["TREE"] = true;
    defines["TREE_LEAVES"] = this.part === "leaves";
    defines["TREE_FAR"] = this.part === "far";
    defines["TREE_BARK"] = this.part === "bark";
    defines["TREE_DEPTH"] = this.use === "depth";
    defines["TREE_ARENA"] = this.use === "arena";
  }

  override getUniforms() {
    return {
      ubo: ["treeTime", "treeEye", "treeSpan", "treeSun", "treeSunLight"].map((name) => ({ name, size: 4, type: "vec4" })),
      vertex: UNIFORMS,
      fragment: UNIFORMS,
    };
  }

  override bindForSubMesh(ubo: UniformBuffer): void {
    const { eye, toSun: s } = bladeFrame, span = this.span();
    ubo.updateFloat4("treeTime", bladeFrame.time, clearSpace.tiles, 0, 0);
    ubo.updateFloat4("treeEye", eye[0], eye[1], eye[2], 0);
    ubo.updateFloat4("treeSpan", span.in, span.whole, span.out, span.gone);
    ubo.updateFloat4("treeSun", s[0], s[1], s[2], 0);
    const l = lightOff("leaves") ? [0, 0, 0] as const : bladeFrame.sunLight;
    ubo.updateFloat4("treeSunLight", l[0], l[1], l[2], 0);
  }

  override getCustomCode(shaderType: string): Record<string, string> | null {
    if (shaderType === "vertex") {
      const code = { CUSTOM_VERTEX_DEFINITIONS: VERTEX_DEFS, CUSTOM_VERTEX_UPDATE_WORLDPOS: this.part === "far" ? FAR_VERTEX : VERTEX };
      return this.part !== "leaves" ? code : { ...code, [SHADE_AT[0]]: SHADE_AT[1] };
    }
    const code: Record<string, string> = {
      CUSTOM_FRAGMENT_DEFINITIONS: "varying vec4 vTree;\nvarying vec3 vTreeOut;\n#ifdef TREE_FAR\nvarying vec3 vTreeSide;\n#endif",
      CUSTOM_FRAGMENT_MAIN_BEGIN: FADE, CUSTOM_FRAGMENT_UPDATE_DIFFUSE: TINT,
    };
    if (this.use === "depth") return { ...code, "!if\\s*\\(baseColor\\.a<alphaCutOff\\)\\s*discard;": CUT.leaves, CUSTOM_FRAGMENT_UPDATE_DIFFUSE: DEPTH_ONLY };
    if (this.part === "bark") return { ...code, CUSTOM_FRAGMENT_BEFORE_FOG: BARK_LIGHT };
    if (this.part === "far") code["CUSTOM_FRAGMENT_BEFORE_LIGHTS"] = FAR_NORMAL;
    return {
      ...code, "!if\\s*\\(baseColor\\.a<alphaCutOff\\)\\s*discard;": CUT[this.part], [LEAF_SHADOW[0]]: LEAF_SHADOW[1],
      CUSTOM_FRAGMENT_BEFORE_FOG: LEAF_LIGHT,
    };
  }
}

export function treeIn(material: Material, part: TreePart, span: () => Span, use: TreeUse = "land"): void {
  new TreePlugin(material, part, span, use);
}
