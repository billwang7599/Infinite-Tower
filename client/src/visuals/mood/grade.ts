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

/** The numbers behind Babylon's exposure and contrast setters (checked in `quietly`, so an upgrade can't break it). */
interface QuietFields { _exposure: number; _contrast: number }

// Babylon's setters tell every material to check itself again on any change, though the shaders only switch on
// whether exposure and contrast are exactly 1 and the post process reads the numbers every frame. Blended while you
// walk between moods, they change every frame, and those checks cost most of the frame. So a change that leaves
// both on the same side of 1 is written quietly; drawn, it's the same.
function setExposureContrast(config: ImageProcessingConfiguration, exposure: number, contrast: number): void {
  const fields = config as unknown as QuietFields;
  const quiet = typeof fields._exposure === "number" && typeof fields._contrast === "number"
    && (exposure === 1) === (config.exposure === 1) && (contrast === 1) === (config.contrast === 1);
  if (quiet) {
    fields._exposure = exposure;
    fields._contrast = contrast;
    return;
  }
  config.exposure = exposure;
  config.contrast = contrast;
}

export function applyGrade(config: ImageProcessingConfiguration, grade: Grade): void {
  config.toneMappingEnabled = true;
  if (config.toneMappingType !== TONE_MAPPING) config.toneMappingType = TONE_MAPPING;
  setExposureContrast(config, grade.exposure, grade.contrast);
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
