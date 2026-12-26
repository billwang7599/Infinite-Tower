/**
 * The overworld's soft far edge: only the top of the frame, where the land is far off, softens a little, as a
 * miniature's lens would; everything near stays sharp. Only looking down at the land: looking out level or up, the top
 * of the frame is sky and far hills, and stays as it is. One cheap pass, every tier.
 */
import type { UniversalCamera } from "@babylonjs/core/Cameras/universalCamera.js";
import { Constants } from "@babylonjs/core/Engines/constants.js";
import { Effect } from "@babylonjs/core/Materials/effect.js";
import { PostProcess } from "@babylonjs/core/PostProcesses/postProcess.js";

/** Where the softening starts (a share of the frame's height from its bottom) and its widest, px at 720 lines. */
export const TILT_SHIFT = { fromY: 0.72, maxRadiusPx: 2.2 } as const;
/** None looking down by less than the first, all of it from the second. */
const DOWN_RAD = { none: 0.45, all: 0.8 } as const;

export const tiltShiftShare = (viewRad: number): number =>
  Math.min(1, Math.max(0, (viewRad - DOWN_RAD.none) / (DOWN_RAD.all - DOWN_RAD.none)));

Effect.ShadersStore["tiltShiftFragmentShader"] = `
precision highp float;
varying vec2 vUV;
uniform sampler2D textureSampler;
uniform vec2 texelSize;
uniform float maxRadiusPx;
void main(void) {
  // Only the far edge (the frame's top, where the land is far off) softens, gently: near things stay sharp.
  float d = smoothstep(${TILT_SHIFT.fromY.toFixed(3)}, 1.0, vUV.y);
  float r = d * d * maxRadiusPx;
  vec4 sum = texture2D(textureSampler, vUV);
  if (r >= 0.5) {
    for (int i = 0; i < 16; i++) {
      float f = float(i), a = f * 2.39996;
      sum += texture2D(textureSampler, vUV + vec2(cos(a), sin(a)) * r * sqrt((f + 0.5) / 16.0) * texelSize);
    }
    sum /= 17.0;
  }
  gl_FragColor = sum;
}`;

export function tiltShift(camera: UniversalCamera): void {
  const pass = new PostProcess(
    "overworld-tilt-shift", "tiltShift", ["texelSize", "maxRadiusPx"], null, 1, camera,
    Constants.TEXTURE_BILINEAR_SAMPLINGMODE, undefined, false, undefined, Constants.TEXTURETYPE_HALF_FLOAT,
  );
  pass.onApply = (effect) => {
    effect.setFloat2("texelSize", 1 / pass.width, 1 / pass.height);
    effect.setFloat("maxRadiusPx", TILT_SHIFT.maxRadiusPx * tiltShiftShare(camera.rotation.x) * (pass.height / 720));
  };
}
