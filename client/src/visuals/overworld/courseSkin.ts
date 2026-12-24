import { MaterialPluginBase } from "@babylonjs/core/Materials/materialPluginBase.js";
import { ShaderLanguage } from "@babylonjs/core/Materials/shaderLanguage.js";
import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";

/**
 * The painted look's masonry on the smithy, whose model has plain colours: soft-jointed courses of brick or stone (or
 * boards) in tones of the part's own colour, laid level in the world as the houses' walls are (paint/cellKit.ts).
 * Only tones, never light. `high` and `long`: one block's size in tiles; `spread`: how far blocks differ.
 */
export interface Courses { high: number; long: number; joint: number; spread: number }

const BY_PART: [RegExp, Courses][] = [
  [/^forge-brick$/, { high: 0.13, long: 0.27, joint: 0.012, spread: 0.3 }],
  [/^forge-stone$/, { high: 0.3, long: 0.46, joint: 0.016, spread: 0.22 }],
  [/^forge-wood$/, { high: 0.16, long: 3, joint: 0.01, spread: 0.2 }],
];

export const coursesOf = (materialName: string): Courses | null =>
  BY_PART.find(([pattern]) => pattern.test(materialName))?.[1] ?? null;

const f = (x: number) => x.toFixed(4);

const VERTEX_DEFS = "varying vec3 vCoursePos;\nvarying vec3 vCourseNormal;";
const VERTEX = "vCoursePos = worldPos.xyz;\nvCourseNormal = normalize(mat3(finalWorld) * normalUpdated);";
const FRAGMENT_DEFS = `${VERTEX_DEFS}
float courseHash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }`;

function fragment(c: Courses): string {
  return `{
  vec3 cN = abs(vCourseNormal);
  // A top's courses run along x; a side's go up the wall, along whichever way it runs.
  vec2 cP = cN.y > 0.8 ? vCoursePos.xz : vec2(cN.x > cN.z ? vCoursePos.z : vCoursePos.x, vCoursePos.y);
  float cRow = floor(cP.y / ${f(c.high)});
  float cAlong = cP.x / ${f(c.long)} + 0.5 * mod(cRow, 2.0);
  vec2 cIn = vec2(fract(cAlong) * ${f(c.long)}, fract(cP.y / ${f(c.high)}) * ${f(c.high)});
  float cEdge = min(min(cIn.x, ${f(c.long)} - cIn.x), min(cIn.y, ${f(c.high)} - cIn.y));
  // From afar a joint is thinner than a pixel: it fades out rather than shimmer.
  float cSoft = fwidth(cP.y) + fwidth(cP.x);
  float cFace = smoothstep(${f(c.joint * 0.3)}, ${f(c.joint * 1.6)} + cSoft, cEdge + cSoft * 0.5);
  float cOwn = (courseHash(vec2(floor(cAlong), cRow)) - 0.5) * ${f(c.spread)};
  float cLit = (cIn.y / ${f(c.high)} - 0.5) * 0.14;
  baseColor.rgb *= (1.0 + cOwn + cLit) * mix(0.62, 1.0, cFace);
}`;
}

class CourseSkinPlugin extends MaterialPluginBase {
  constructor(material: StandardMaterial) {
    super(material, "CourseSkin", 206, { PLUGIN_COURSESKIN: true }, true, true);
  }

  override getClassName(): string { return "CourseSkinPlugin"; }

  override isCompatible(language: ShaderLanguage): boolean { return language === ShaderLanguage.GLSL; }

  override getCustomCode(shaderType: string): Record<string, string> | null {
    if (shaderType === "vertex") return { CUSTOM_VERTEX_DEFINITIONS: VERTEX_DEFS, CUSTOM_VERTEX_UPDATE_WORLDPOS: VERTEX };
    // By the material's name, not a field: Babylon asks for the code inside super(), before a field could be set.
    const courses = coursesOf(this._material.name);
    return courses && { CUSTOM_FRAGMENT_DEFINITIONS: FRAGMENT_DEFS, CUSTOM_FRAGMENT_UPDATE_DIFFUSE: fragment(courses) };
  }
}

/** Lays the material's courses, once; parts with none (metal, leather, coal, glows) stay plain. */
export function courseSkinIn(material: StandardMaterial): void {
  if (material.disableLighting || !coursesOf(material.name) || material.pluginManager?.getPlugin("CourseSkin")) return;
  new CourseSkinPlugin(material);
}
