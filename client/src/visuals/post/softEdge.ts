/**
 * An arena's sun shadows keep a soft edge even right behind what casts them. Babylon's contact hardening measures a
 * shadow's blur by how far the caster stands from the ground as a share of the light's whole reach (about 100 m), so a
 * fighter's shadow got a blur under one map texel, and from the arena's close camera every texel showed as a step.
 *
 * Patched into Babylon's shader: a generator whose frustum edge falloff (unused, always 0 in the game) is negative has
 * its edges at least that wide, as a share of the map, widening with the caster's distance; its blocker search is
 * turned per pixel and thicker toward its middle, or a thin blade slips between the samples and its shadow breaks up.
 * With a falloff of 0 (the overworld's) every shadow is drawn exactly as Babylon draws it.
 */
import { ShaderStore } from "@babylonjs/core/Engines/shaderStore.js";
import type { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator.js";
import { shadowsFragmentFunctions } from "@babylonjs/core/Shaders/ShadersInclude/shadowsFragmentFunctions.js";

/** The edge's added half-width over a caster's distance along the light, both as shares (of the map; of its depth). */
export const WIDEN = 0.04;
/** The blocker search's reach as a share of the light's size: a hand or two, or a thin leg is missed by every sample. */
const SEEK_SHARE = 0.35;

/** × how much of the light is blocked, up to all of it: blurred over more than its own width, a blade or an ankle came out
 * too faint to see, and a fighter's shadow no longer met its feet. */
export const THIN_GAIN = 1.6;

const FUNCTION = "float computeShadowWithPCSS(";
const PATCHES: [from: string, to: string][] = [
  ["float blockerDepth=0.0;", "float softEdge=max(-frustumEdgeFalloff,0.0);float softTurn=getRand(vPositionFromLight.xy)*6.2831853;"
    + "vec2 softRot=vec2(cos(softTurn),sin(softTurn));float blockerDepth=0.0;"],
  ["blockerDepth=TEXTUREFUNC(depthSampler,uvDepth.xy+(lightSizeUV*shadowMapSizeInverse*PoissonSamplers32[i].xy),0.).r;",
    "vec2 seek=PoissonSamplers32[i].xy;if (softEdge>0.0) seek=vec2(seek.x*softRot.x-seek.y*softRot.y,seek.y*softRot.x+seek.x*softRot.y)"
    + `*(float(i)+0.5)*${SEEK_SHARE.toFixed(3)}/float(searchTapCount);`
    + "blockerDepth=TEXTUREFUNC(depthSampler,uvDepth.xy+(lightSizeUV*shadowMapSizeInverse*seek),0.).r;"],
  ["float filterRadius=penumbraRatio*lightSizeUV*shadowMapSizeInverse;",
    "float filterRadius=penumbraRatio*lightSizeUV*shadowMapSizeInverse;"
    + `if (softEdge>0.0) filterRadius=min(softEdge+(depthMetric-avgBlockerDepth)*${WIDEN.toFixed(3)},`
    + `${SEEK_SHARE.toFixed(3)}*lightSizeUV*shadowMapSizeInverse);`],
  ["shadow/=float(pcfTapCount);",
    `shadow/=float(pcfTapCount);if (softEdge>0.0) shadow=1.0-min(1.0,(1.0-shadow)*${THIN_GAIN.toFixed(1)});`],
  ["return computeFallOff(shadow,clipSpace.xy,frustumEdgeFalloff);", "return computeFallOff(shadow,clipSpace.xy,max(frustumEdgeFalloff,0.0));"],
];

/** Babylon's shadow functions with the patches above in the plain (not cascaded) contact-hardening one. */
export function softened(shader: string): string {
  const from = shader.indexOf(FUNCTION), to = shader.indexOf("#define inline", from);
  if (from < 0 || to < 0) throw new Error("Babylon's soft shadow shader changed");
  let body = shader.slice(from, to);
  for (const [was, now] of PATCHES) {
    if (body.split(was).length !== 2) throw new Error(`Babylon's soft shadow shader changed: ${was}`);
    body = body.replace(was, () => now);
  }
  return shader.slice(0, from) + body + shader.slice(to);
}

// Shaders load lazily and keep an include already in the store, so this stands for every material.
ShaderStore.IncludesShadersStore[shadowsFragmentFunctions.name] = softened(shadowsFragmentFunctions.shader);

/** `share`: the edge's least half-width as a share of the shadow map; 0 for Babylon's own edges. */
export function softenEdges(shadows: ShadowGenerator, share: number): void {
  shadows.frustumEdgeFalloff = -share;
}
