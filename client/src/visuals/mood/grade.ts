/**
 * A mood's colour grade: the camera's exposure, contrast and colour curves, applied to the scene's image processing
 * (which both scenes' post pipelines draw with). One tone mapper for every place, so walking between moods never
 * pops; only the grade's numbers blend.
 */
import { ColorCurves } from "@babylonjs/core/Materials/colorCurves.js";
import { ImageProcessingConfiguration } from "@babylonjs/core/Materials/imageProcessingConfiguration.js";

/** Hue in degrees; density and saturation from -100 to 100, as Babylon's ColorCurves take them. */
export interface Tone { hue: number; density: number; saturation: number }

export interface Grade {
  exposure: number;
  contrast: number;
  global: Tone;
  shadows: Tone;
  highlights: Tone;
  /** How hard the frame's corners darken. */
  vignette: number;
}

/** Picked over ACES (plan/agent-picks.md): ACES greys bright colour out and crushes the dark places' shadows. */
export const TONE_MAPPING = ImageProcessingConfiguration.TONEMAPPING_KHR_PBR_NEUTRAL;

export function applyGrade(config: ImageProcessingConfiguration, grade: Grade): void {
  config.toneMappingEnabled = true;
  if (config.toneMappingType !== TONE_MAPPING) config.toneMappingType = TONE_MAPPING;
  config.exposure = grade.exposure;
  config.contrast = grade.contrast;
  const curves = config.colorCurves ?? new ColorCurves();
  curves.globalHue = grade.global.hue;
  curves.globalDensity = grade.global.density;
  curves.globalSaturation = grade.global.saturation;
  curves.shadowsHue = grade.shadows.hue;
  curves.shadowsDensity = grade.shadows.density;
  curves.shadowsSaturation = grade.shadows.saturation;
  curves.highlightsHue = grade.highlights.hue;
  curves.highlightsDensity = grade.highlights.density;
  curves.highlightsSaturation = grade.highlights.saturation;
  config.colorCurves = curves;
  config.colorCurvesEnabled = true;
  config.vignetteEnabled = grade.vignette > 0;
  config.vignetteWeight = grade.vignette;
}

const copyTone = (t: Tone): Tone => ({ ...t });

export const copyGrade = (g: Grade): Grade =>
  ({ ...g, global: copyTone(g.global), shadows: copyTone(g.shadows), highlights: copyTone(g.highlights) });

/** Hue turns the short way round. */
function blendTone(t: Tone, to: Tone, k: number): void {
  const turn = ((((to.hue - t.hue) % 360) + 540) % 360) - 180;
  t.hue = (t.hue + turn * k + 360) % 360;
  t.density += (to.density - t.density) * k;
  t.saturation += (to.saturation - t.saturation) * k;
}

/** Moves `grade` a share `k` of the way to `to`, in place. */
export function blendGrade(grade: Grade, to: Grade, k: number): Grade {
  grade.exposure += (to.exposure - grade.exposure) * k;
  grade.contrast += (to.contrast - grade.contrast) * k;
  grade.vignette += (to.vignette - grade.vignette) * k;
  blendTone(grade.global, to.global, k);
  blendTone(grade.shadows, to.shadows, k);
  blendTone(grade.highlights, to.highlights, k);
  return grade;
}
