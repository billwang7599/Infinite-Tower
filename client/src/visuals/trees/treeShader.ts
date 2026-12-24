/**
 * What the trees' materials add to a plain one (treePlugin.ts): the wind, each tree's own green, light through and
 * round the leaves, leaf edges that hold at any distance, and one detail giving way to the next.
 */
import { WIND, WIND_GLSL } from "../overworld/wind.js";

/** Metres are the overworld's tiles here: a crown's edge leans this far in a full gust, its leaves shake this much
 * (by a fight under a pixel's worth, or the outline's still depth would show past them, and the crown stands). */
export const SWAY = { lean: 0.075, flutter: 0.022, arenaFlutter: 0.006 };
/** Light on the leaves. `soft`: how hard their brightest light is held back, so a sunlit crown keeps its leaves' shape;
 * `through`: sunlight through them, looking toward the sun, never past `most` of it, and `wrap` a little of it from any
 * side; `cool`: how far the shade leans to the sky, `warm`: the lit side to the sun; `plain`: how much of a low sun's
 * yellow is let go, which on green is neon lime. */
const LEAF = { soft: 0.75, through: 0.34, most: 0.55, sharpness: 5, wrap: 0.09, cool: 0.14, warm: 0.12, plain: 0.42 };
/** By day the shade under and behind a crown still takes the sky's light: this much more of it at its darkest. */
const SHADE_LIFT = 0.75;
/** How a far picture's flat crown is rounded for the light: to its sides, its top, and toward you. */
const FAR_ROUND = { side: 0.95, up: 0.75, sky: 0.2, front: 0.65 };
/** Where a cluster is eaten away: from gone to whole, by how far it's turned to the eye, and by its nearness as a
 * share of the clear space before the eye. */
const CUT = { edgeOn: [0.03, 0.24], near: [0.72, 1], wood: [0.9, 1] } as const;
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
#ifdef TREE_FAR
varying vec3 vTreeSide;
#endif
${WIND_GLSL}
float treeHash(vec2 p) { return fract(sin(dot(floor(p * 8.0), vec2(12.9898, 78.233))) * 43758.5453); }`;

/** `vTree`: how much of it is drawn (0..1, less: thinning in; -1..0, thinning out), its own number, its height, its shade.
 * `vTreeOut`: in the depth pass its distance, in a far picture its place on it. */
export const VERTEX = `{
  vec3 treeRoot = finalWorld[3].xyz;
  float treeDist = distance(treeRoot.xz, treeEye.xz);
  float treeIn = smoothstep(treeSpan.x, treeSpan.y, treeDist), treeOut = 1.0 - smoothstep(treeSpan.z, treeSpan.w, treeDist);
  vTree = vec4(treeOut < 1.0 ? treeOut - 1.0 : treeIn, treeHash(treeRoot.xz), position.y, color.g);
  float treeLoose = color.a, treeSize = length(finalWorld[1].xyz);
  vec2 treeWind = windAt(treeRoot.xz, treeTime.x);
  float treeUp = clamp(position.y * 0.16, 0.0, 1.0);
#ifndef TREE_ARENA
  worldPos.xz += vec2(${f(WIND.dirX)}, ${f(WIND.dirZ)}) * treeWind.x * treeUp * treeUp * ${f(SWAY.lean)};
#endif
#ifdef TREE_LEAVES
  float treePhase = dot(floor(worldPos.xyz * 2.2), vec3(1.7, 2.3, 3.1));
  vec2 treeGust = windAt(worldPos.xz, treeTime.x);
  worldPos.xyz += vec3(sin(treeTime.x * 2.1 + treePhase), 0.7 * sin(treeTime.x * 2.7 + treePhase * 1.7), cos(treeTime.x * 1.8 + treePhase))
    * treeLoose * (0.35 + treeGust.x)
#ifdef TREE_ARENA
    * ${f(SWAY.arenaFlutter)};
#else
    * ${f(SWAY.flutter)};
#endif
#endif
#ifdef TREE_DEPTH
  vTreeOut = vec3((view * worldPos).z, 0.0, 0.0);
#endif
}`;

/** Where a leaf looks up whether the sun reaches it. */
export const SHADE_AT: readonly [string, string] = [
  "!vPositionFromLight(\\d+)\\s*=\\s*lightMatrix\\1\\s*\\*\\s*worldPos;", `vPositionFromLight$1=lightMatrix$1*(worldPos+vec4(treeSun.xyz*${f(SHADE_OFF)},0.0));`,
];

/** Leaves take the soft shadow's fewest samples whatever the tier asks of the ground: a crown is drawn many leaves deep,
 * and its own speckle hides the difference. */
export const LEAF_SHADOW: readonly [string, string] = ["!computeShadowWithPCSS(?:32|64)\\((?=vPositionFromLight)", "computeShadowWithPCSS16("];

/** The depth pass wants only how far off it is (post/depth.ts): done, before any light is reckoned. */
export const DEPTH_ONLY = `gl_FragColor = vec4(vTreeOut.x, 0.0, 0.0, 1.0);
return;`;

/** Wood goes through the ordered 4 x 4 pattern: one detail takes the pixels the other leaves. Wood too near the eye goes
 * as its leaves do (leafEdge), or a crown cut open would leave its bare limbs. */
export const FADE = `#ifdef TREE_BARK
{
  float treeShare = vTree.x < 0.0 ? 1.0 + vTree.x : vTree.x;
  treeShare *= smoothstep(${f(CUT.wood[0])}, ${f(CUT.wood[1])}, distance(vPositionW, treeEye.xyz) / max(treeTime.y, 0.001));
  if (treeShare < 1.0) {
    vec2 treeP = mod(floor(gl_FragCoord.xy), 4.0), treeLo = mod(treeP, 2.0), treeHi = floor(treeP * 0.5);
    float treeStep = (4.0 * mod(2.0 * treeLo.x + 3.0 * treeLo.y, 4.0) + mod(2.0 * treeHi.x + 3.0 * treeHi.y, 4.0) + 0.5) / 16.0;
    if (vTree.x < 0.0 ? treeShare < treeStep : treeShare < 1.0 - treeStep) discard;
  }
}
#endif`;

/** Leaves go patch by patch, each eaten in from its leaves' own edges: dots stood out against the sky over every crown
 * between two details. The one coming is all but there before the other goes, so no hole opens between them. */
const LEAF_FADE = `float treeShare = vTree.x < 0.0 ? 1.0 + vTree.x : vTree.x;
  if (treeShare < 1.0) {
    vec3 treeQ = vPositionW * 2.7 + 1.3 * sin(vPositionW.zxy * 2.1 + vTree.y * 9.0);
    float treePatch = 0.5 + 0.5 * sin(treeQ.x) * sin(treeQ.y) * sin(treeQ.z);
    baseColor.a *= smoothstep(treePatch - 0.12, treePatch + 0.12, treeShare * 1.9 - 0.12);
  }`;

/** Each mip halves the leaves into the gaps between them: a crown would thin to nothing far off. Its paint is raised
 * by the mip it's read at. Two more cuts eat a cluster away from its edges in, so none is ever seen through: one seen
 * edge on, a bare splinter, and one between you and the walker, too near the eye (`treeTime.y`) to be anything but in the way. */
export const leafEdge = (widthPx: number, heightPx: number): string => `{
  const vec2 treePx = vec2(${f(widthPx)}, ${f(heightPx)});
  vec2 treeDx = dFdx(vDiffuseUV) * treePx, treeDy = dFdy(vDiffuseUV) * treePx;
  float treeMip = max(0.0, 0.5 * log2(max(dot(treeDx, treeDx), dot(treeDy, treeDy))));
  baseColor.a *= 1.0 + treeMip * 0.28;
  ${LEAF_FADE}
#if defined(TREE_LEAVES) && !defined(TREE_ARENA)
  float treeEdgeOn = abs(dot(normalize(cross(dFdx(vPositionW), dFdy(vPositionW))), viewDirectionW));
  float treeNear = distance(vPositionW, treeEye.xyz) / max(treeTime.y, 0.001);
  baseColor.a *= smoothstep(${f(CUT.edgeOn[0])}, ${f(CUT.edgeOn[1])}, treeEdgeOn) * smoothstep(${f(CUT.near[0])}, ${f(CUT.near[1])}, treeNear);
#endif
}
if (baseColor.a < alphaCutOff) discard;`;

/** Each tree its own green, a little warmer or cooler than the next. */
export const TINT = `baseColor.rgb *= mix(vec3(0.86, 0.92, 0.9), vec3(1.06, 1.03, 0.92), vTree.y);`;

/** `treeLit` raised where it's darkest, as far as it's day. */
const LIFT = `treeLit *= 1.0 + ${f(SHADE_LIFT)} * (1.0 - smoothstep(0.1, 0.75, treeMost)) * smoothstep(0.5, 1.6, treeSunMost);`;

/** The bark's light: the same lift. */
export const BARK_LIGHT = `{
  vec3 treeLit = max(diffuseBase * diffuseColor + vAmbientColor, 0.0);
  float treeMost = max(treeLit.r, max(treeLit.g, treeLit.b)), treeSunMost = max(treeSunLight.r, max(treeSunLight.g, treeSunLight.b));
  ${LIFT}
  color.rgb = baseColor.rgb * min(treeLit, vec3(1.0));
}`;

/**
 * A far picture (farTrees.ts): each corner at the tree's root, its place on the picture in `normal`; it's turned upright
 * to the eye here, and folded to nothing where the tree itself is drawn. `vTreeOut`: across and up from the crown's middle.
 */
export const FAR_VERTEX = `{
  vec3 treeRoot = position;
  vec2 treeTo = treeEye.xz - treeRoot.xz;
  float treeDist = max(length(treeTo), 0.001), treeShown = smoothstep(treeSpan.x, treeSpan.y, treeDist);
  treeTo /= treeDist;
  vTree = vec4(treeShown, treeHash(treeRoot.xz), normal.y, 0.8);
  vTreeSide = vec3(-treeTo.y, 0.0, treeTo.x);
  vTreeOut = vec3(normal.x, normal.y - 0.55 * normal.z, 0.0) / (0.5 * normal.z);
  vec2 treeWind = windAt(treeRoot.xz, treeTime.x);
  float treeUp = clamp(normal.y * 0.32, 0.0, 1.0);
  worldPos.xyz = treeShown > 0.0 ? treeRoot + vTreeSide * normal.x + vec3(0.0, normal.y, 0.0) : treeRoot;
  worldPos.xz += vec2(${f(WIND.dirX)}, ${f(WIND.dirZ)}) * treeWind.x * treeUp * treeUp * ${f(SWAY.lean)};
}`;

export const FAR_NORMAL = `{
  vec3 treeFront = vec3(vTreeSide.z, 0.0, -vTreeSide.x);
  normalW = normalize(vTreeSide * vTreeOut.x * ${f(FAR_ROUND.side)} + vec3(0.0, vTreeOut.y * ${f(FAR_ROUND.up)} + ${f(FAR_ROUND.sky)}, 0.0) + treeFront * ${f(FAR_ROUND.front)});
}`;

/** The leaves' light, over what the scene's lights made of them (which stops dead at white: a crown was one flat green). */
export const LEAF_LIGHT = `{
  vec3 treeLit = max(diffuseBase * diffuseColor + vAmbientColor, 0.0);
  float treeMost = max(treeLit.r, max(treeLit.g, treeLit.b));
  treeLit *= (1.0 + ${f(LEAF.soft)}) / (1.0 + ${f(LEAF.soft)} * treeMost);
  float treeSunMost = max(treeSunLight.r, max(treeSunLight.g, treeSunLight.b));
  ${LIFT}
  treeLit = mix(treeLit, vec3(dot(treeLit, vec3(0.3, 0.5, 0.2))), ${f(LEAF.plain)});
  float treeFacing = dot(normalW, treeSun.xyz), treeLight = smoothstep(-0.25, 0.75, treeFacing);
  vec3 treeWarm = treeSunLight.rgb / max(treeSunMost, 0.0001), treeOn = vec3(step(0.0001, treeSunMost));
  treeLit *= mix(vec3(1.0), mix(vec3(${f(1 - LEAF.cool)}, 1.0 - ${f(LEAF.cool * 0.35)}, 1.0), mix(vec3(1.0), treeWarm, ${f(LEAF.warm)}) * 0.97, treeLight), treeOn);
  float treeBack = pow(max(dot(-viewDirectionW, treeSun.xyz), 0.0), ${f(LEAF.sharpness)});
  float treeThin = vTree.w * vTree.w * clamp(treeSun.y * 4.0 + 0.25, 0.0, 1.0);
  treeLit += treeSunLight.rgb * treeThin * (treeBack * ${f(LEAF.through)} + ${f(LEAF.wrap)} * (1.0 - treeLight)) * ${f(LEAF.most)} / max(${f(LEAF.most)}, treeSunMost * 0.4);
  color.rgb = baseColor.rgb * treeLit;
}`;
