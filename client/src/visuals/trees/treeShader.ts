/**
 * What the trees' materials add to a plain one (treePlugin.ts): the wind, each tree's own green, light through and
 * round the leaves, leaf edges that hold at any distance, and one detail giving way to the next.
 */
import { WIND, WIND_GLSL } from "../overworld/wind.js";

/** Metres are the overworld's tiles here: a crown's edge leans this far in a full gust, its leaves shake this much. */
export const SWAY = { lean: 0.075, flutter: 0.022 };
/** Light on the leaves. `soft`: how hard their brightest light is held back, so a sunlit crown keeps its leaves' shape;
 * `through`: sunlight through them, looking toward the sun, never past `most` of it, and `wrap` a little of it from any
 * side; `cool`: how far the shade leans to the sky, `warm`: the lit side to the sun. */
const LEAF = { soft: 0.75, through: 0.34, most: 0.55, sharpness: 5, wrap: 0.09, cool: 0.14, warm: 0.22 };
/** A crown is shaded by what stands this far (tiles) toward the sun from it, not by its own next leaf, whose edge drew
 * lines over it. */
const SHADE_OFF = 0.4;

const f = (x: number) => x.toFixed(4);

export const UNIFORMS = `uniform vec4 treeTime;
uniform vec4 treeEye;
uniform vec4 treeSpan;
uniform vec4 treeSun;
uniform vec4 treeSunLight;`;

export const VERTEX_DEFS = `varying vec4 vTree;
varying vec3 vTreeOut;
${WIND_GLSL}
float treeHash(vec2 p) { return fract(sin(dot(floor(p * 8.0), vec2(12.9898, 78.233))) * 43758.5453); }`;

/** `vTree`: how much of it is drawn (0..1, less: thinning in; -1..0, thinning out), its own number, its height, its shade. */
export const VERTEX = `{
  vec3 treeRoot = finalWorld[3].xyz;
  float treeDist = distance(treeRoot.xz, treeEye.xz);
  float treeIn = smoothstep(treeSpan.x, treeSpan.y, treeDist), treeOut = 1.0 - smoothstep(treeSpan.z, treeSpan.w, treeDist);
  vTree = vec4(treeOut < 1.0 ? treeOut - 1.0 : treeIn, treeHash(treeRoot.xz), position.y, color.g);
  float treeLoose = color.a, treeSize = length(finalWorld[1].xyz);
  vec2 treeWind = windAt(treeRoot.xz, treeTime.x);
  float treeUp = clamp(position.y * 0.16, 0.0, 1.0);
  worldPos.xz += vec2(${f(WIND.dirX)}, ${f(WIND.dirZ)}) * treeWind.x * treeUp * treeUp * ${f(SWAY.lean)};
#ifdef TREE_LEAVES
  float treePhase = dot(floor(worldPos.xyz * 2.2), vec3(1.7, 2.3, 3.1));
  vec2 treeGust = windAt(worldPos.xz, treeTime.x);
  worldPos.xyz += vec3(sin(treeTime.x * 2.1 + treePhase), 0.7 * sin(treeTime.x * 2.7 + treePhase * 1.7), cos(treeTime.x * 1.8 + treePhase))
    * ${f(SWAY.flutter)} * treeLoose * (0.35 + treeGust.x);
#endif
  vTreeOut = worldPos.xyz - treeRoot;
}`;

/** Where a leaf looks up whether the sun reaches it. */
export const SHADE_AT: readonly [string, string] = [
  "!vPositionFromLight(\\d+)\\s*=\\s*lightMatrix\\1\\s*\\*\\s*worldPos;", `vPositionFromLight$1=lightMatrix$1*(worldPos+vec4(treeSun.xyz*${f(SHADE_OFF)},0.0));`,
];

/** Drawn through the ordered 4 x 4 pattern: one detail takes the pixels the other leaves. */
export const FADE = `{
  float treeShare = vTree.x < 0.0 ? 1.0 + vTree.x : vTree.x;
  if (treeShare < 1.0) {
    vec2 treeP = mod(floor(gl_FragCoord.xy), 4.0), treeLo = mod(treeP, 2.0), treeHi = floor(treeP * 0.5);
    float treeStep = (4.0 * mod(2.0 * treeLo.x + 3.0 * treeLo.y, 4.0) + mod(2.0 * treeHi.x + 3.0 * treeHi.y, 4.0) + 0.5) / 16.0;
    if (vTree.x < 0.0 ? treeShare < treeStep : treeShare < 1.0 - treeStep) discard;
  }
}`;

/** Each mip halves the leaves into the gaps between them: a crown would thin to nothing far off. Its paint is raised
 * by the mip it's read at, and its edge drawn a pixel wide. */
export const LEAF_EDGE = `{
  vec2 treeDx = dFdx(vDiffuseUV) * vec2(2048.0, 1024.0), treeDy = dFdy(vDiffuseUV) * vec2(2048.0, 1024.0);
  float treeMip = max(0.0, 0.5 * log2(max(dot(treeDx, treeDx), dot(treeDy, treeDy))));
  baseColor.a *= 1.0 + treeMip * 0.28;
}
if (baseColor.a < alphaCutOff) discard;`;

/** Each tree its own green, a little warmer or cooler than the next. */
export const TINT = `baseColor.rgb *= mix(vec3(0.86, 0.92, 0.9), vec3(1.1, 1.05, 0.9), vTree.y);`;

/** The leaves' light, over what the scene's lights made of them (which stops dead at white: a crown was one flat green). */
export const LEAF_LIGHT = `{
  vec3 treeLit = max(diffuseBase * diffuseColor + vAmbientColor, 0.0);
  float treeMost = max(treeLit.r, max(treeLit.g, treeLit.b));
  treeLit *= (1.0 + ${f(LEAF.soft)}) / (1.0 + ${f(LEAF.soft)} * treeMost);
  float treeSunMost = max(treeSunLight.r, max(treeSunLight.g, treeSunLight.b));
  float treeFacing = dot(normalW, treeSun.xyz), treeLight = smoothstep(-0.25, 0.75, treeFacing);
  vec3 treeWarm = treeSunLight.rgb / max(treeSunMost, 0.0001), treeOn = vec3(step(0.0001, treeSunMost));
  treeLit *= mix(vec3(1.0), mix(vec3(${f(1 - LEAF.cool)}, 1.0 - ${f(LEAF.cool * 0.35)}, 1.0), mix(vec3(1.0), treeWarm, ${f(LEAF.warm)}) * 1.04, treeLight), treeOn);
  float treeBack = pow(max(dot(-viewDirectionW, treeSun.xyz), 0.0), ${f(LEAF.sharpness)});
  float treeThin = vTree.w * vTree.w * clamp(treeSun.y * 4.0 + 0.25, 0.0, 1.0);
  treeLit += treeSunLight.rgb * treeThin * (treeBack * ${f(LEAF.through)} + ${f(LEAF.wrap)} * (1.0 - treeLight)) * ${f(LEAF.most)} / max(${f(LEAF.most)}, treeSunMost * 0.4);
  color.rgb = baseColor.rgb * treeLit;
}`;
