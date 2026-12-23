/**
 * Smooth edges by quality tier, for a scene's post pipeline (which draws into its own target, so the canvas's own
 * antialiasing never reaches it): low smooths with FXAA, cheap but soft; medium and up take 4× MSAA, which keeps
 * textures' pixels crisp and only smooths the edges of shapes. Kept in step when the tier changes, until the
 * pipeline's scene is disposed (each fight makes a new one, which a kept listener would hold on to).
 */
import type { DefaultRenderingPipeline } from "@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/defaultRenderingPipeline.js";
import { quality, type ByTier, type QualityTier } from "../quality.js";

export interface EdgeSmoothing { samples: number; fxaa: boolean }

export const ANTIALIAS: ByTier<EdgeSmoothing> = {
  low: { samples: 1, fxaa: true },
  medium: { samples: 4, fxaa: false },
  high: { samples: 4, fxaa: false },
  ultra: { samples: 4, fxaa: false },
};

export function antialias(pipeline: DefaultRenderingPipeline, tier: () => QualityTier = () => quality.tier()): () => void {
  const fit = () => {
    const want = ANTIALIAS[tier()];
    if (pipeline.samples !== want.samples) pipeline.samples = want.samples;
    if (pipeline.fxaaEnabled !== want.fxaa) pipeline.fxaaEnabled = want.fxaa;
  };
  fit();
  const off = quality.onChange(fit);
  pipeline.scene.onDisposeObservable.addOnce(off);
  return off;
}
