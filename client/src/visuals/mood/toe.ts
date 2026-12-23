/**
 * A gentler toe for Khronos PBR Neutral (grade.ts's TONE_MAPPING), patched into Babylon's image processing shader.
 *
 * Babylon's toe takes from every channel an offset set by the smallest one, x − 6.25x² while x is under 0.08. That
 * offset's share of x grows as a colour darkens, so a warm colour loses its blue first: a shadow's soft edge on the
 * brown arena floor drew as a yellow-brown rim. Ours never takes more than KEPT_SHARE of x, so a darkening colour
 * keeps its hue (the share stops changing), then scales the result to Babylon's luminance, so every colour is drawn
 * exactly as bright as before and `drawnLuminance` still holds. Where Babylon takes at most that share (every
 * brighter colour, and greys) it's Babylon's own result.
 */
import { ShaderStore } from "@babylonjs/core/Engines/shaderStore.js";
import { imageProcessingFunctions } from "@babylonjs/core/Shaders/ShadersInclude/imageProcessingFunctions.js";

/** The most of the smallest channel the toe takes: what Babylon takes from the ruins floor in the midday sun. */
export const KEPT_SHARE = 0.85;

type RGB = [number, number, number];
const W: RGB = [0.2126, 0.7152, 0.0722];
const lum = (c: RGB) => W[0] * c[0] + W[1] * c[1] + W[2] * c[2];

/** Babylon's toe (before the highlight compression), for comparison. */
export function oldNeutralToe(c: RGB): RGB {
  const x = Math.min(...c), offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
  return [c[0] - offset, c[1] - offset, c[2] - offset];
}

/** Ours, as the shader has it. */
export function neutralToe(c: RGB): RGB {
  const x = Math.min(...c), offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
  const kept: RGB = [c[0] - Math.min(offset, KEPT_SHARE * x), c[1] - Math.min(offset, KEPT_SHARE * x),
    c[2] - Math.min(offset, KEPT_SHARE * x)];
  const k = lum(kept);
  if (offset <= KEPT_SHARE * x || k <= 0) return oldNeutralToe(c);
  const s = lum(oldNeutralToe(c)) / k;
  return [kept[0] * s, kept[1] * s, kept[2] * s];
}

const OLD_TOE = "float offset=x<0.08 ? x-6.25*x*x : 0.04;color-=offset;";
const NEW_TOE = `float offset=x<0.08 ? x-6.25*x*x : 0.04;float keptToe=min(offset,${KEPT_SHARE.toFixed(2)}*x);`
  + "if (offset<=keptToe) {color-=offset;} else {vec3 lumW=vec3(0.2126,0.7152,0.0722);"
  + "float lumOld=dot(color-offset,lumW);vec3 kept=color-keptToe;float lumKept=dot(kept,lumW);"
  + "color=lumKept>0.0 ? kept*(lumOld/lumKept) : color-offset;}";

if (!imageProcessingFunctions.shader.includes(OLD_TOE)) throw new Error("Babylon's tone mapping shader changed");
// A dev flag (?toe=0) keeps Babylon's, for before/after pictures.
const keepOld = typeof location !== "undefined" && new URLSearchParams(location.search).get("toe") === "0";
// Shaders load lazily and keep an include already in the store, so this stands for every material and post process.
if (!keepOld) ShaderStore.IncludesShadersStore[imageProcessingFunctions.name] =
  imageProcessingFunctions.shader.replace(OLD_TOE, NEW_TOE);
