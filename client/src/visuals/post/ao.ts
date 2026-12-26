/**
 * Ambient occlusion on high and ultra (aoShader.ts): worked out at half size from the depth the light shafts already
 * use, then blurred and laid on the scene first, before shafts, bloom and the grade. Made at the scene's start (or when
 * the player picks a higher tier), never mid-fight; nothing is allocated per frame.
 */
import type { Camera } from "@babylonjs/core/Cameras/camera.js";
import { Constants } from "@babylonjs/core/Engines/constants.js";
import { EffectRenderer, EffectWrapper } from "@babylonjs/core/Materials/effectRenderer.js";
import { ThinRenderTargetTexture } from "@babylonjs/core/Materials/Textures/thinRenderTargetTexture.js";
import { PostProcess } from "@babylonjs/core/PostProcesses/postProcess.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { ByTier, QualityTier } from "../quality.js";
import type { DepthSource } from "./atmosphere.js";
import "./aoShader.js";

export interface AoLook {
  /** How far round a point other surfaces count, m. */
  radiusM: number;
  strength: number;
  /** Fades out from `fadeM[0]` to `fadeM[1]` away, where the air softens everything anyway. */
  fadeM: readonly [number, number];
  /** The darkest it ever makes anything, × its colour: the shade is never black. */
  floor: number;
}

/**
 * Null: none (low and medium pay nothing). A contact shade only: tight round a foot or a corner, never a wide smudge
 * under a prop on top of its real shadow, and never darker than about a third off.
 */
export const AO: ByTier<AoLook | null> = {
  low: null,
  medium: null,
  high: { radiusM: 0.5, strength: 0.75, fadeM: [30, 55], floor: 0.66 },
  ultra: { radiusM: 0.5, strength: 0.75, fadeM: [40, 75], floor: 0.66 },
};

/** How far (m per m of depth) a point must stand off a pixel's surface to shade it: flat roofs and stone seen at a
 * slant otherwise shaded themselves in bands. */
const PLANE_BIAS = 0.006;

export interface AoPass { dispose(): void }

export function buildAo(scene: Scene, camera: Camera, tier: () => QualityTier, depthOf: DepthSource,
  scale = 1): AoPass {
  const engine = scene.getEngine();
  const size = () => ({
    width: Math.max(1, Math.round(engine.getRenderWidth() / 2)),
    height: Math.max(1, Math.round(engine.getRenderHeight() / 2)),
  });
  let { width, height } = size();
  const target = new ThinRenderTargetTexture(engine, { width, height }, {
    generateMipMaps: false, generateDepthBuffer: false, type: Constants.TEXTURETYPE_HALF_FLOAT,
    samplingMode: Constants.TEXTURE_BILINEAR_SAMPLINGMODE, format: Constants.TEXTUREFORMAT_RGBA,
  });
  target.wrapU = target.wrapV = Constants.TEXTURE_CLAMP_ADDRESSMODE;
  const pass = new EffectWrapper({
    engine, name: "ao-pass", fragmentShader: "aoPass", useShaderStore: true,
    uniformNames: ["depthSize", "frustum", "ao"], samplerNames: ["depthSampler"],
  });
  const renderer = new EffectRenderer(engine);
  let depth: ReturnType<DepthSource> = null;
  let drawn = false;
  pass.onApplyObservable.add(() => {
    const fx = pass.effect, look = AO[tier()]!;
    const tanHalf = Math.tan(camera.fov / 2), aspect = engine.getRenderWidth() / engine.getRenderHeight();
    const d = depth!.getSize();
    fx.setTexture("depthSampler", depth);
    fx.setFloat2("depthSize", d.width, d.height);
    fx.setFloat2("frustum", tanHalf * aspect, tanHalf);
    fx.setFloat4("ao", look.radiusM * scale, look.strength, PLANE_BIAS, look.fadeM[1]);
  });
  const draw = () => {
    drawn = false;
    if (!AO[tier()] || !pass.effect.isReady()) return;
    depth = depthOf();
    if (!depth) return;
    const now = size();
    if (now.width !== width || now.height !== height) {
      ({ width, height } = now);
      target.resize(now);
    }
    renderer.render(pass, target);
    drawn = true;
  };
  const observer = scene.onAfterRenderTargetsRenderObservable.add(() => {
    if (scene.activeCamera === camera) draw();
  });
  const composite = new PostProcess(
    "ao-composite", "aoComposite", ["aoTexel", "look"], ["aoSampler"], 1, null,
    Constants.TEXTURE_BILINEAR_SAMPLINGMODE, engine, false, undefined, Constants.TEXTURETYPE_HALF_FLOAT,
  );
  camera.attachPostProcess(composite, 0);
  composite.onApply = (fx) => {
    const look = AO[tier()];
    fx.setTexture("aoSampler", target);
    fx.setFloat2("aoTexel", 1 / width, 1 / height);
    fx.setFloat4("look", drawn && look ? 1 : 0, look?.fadeM[0] ?? 0, look?.fadeM[1] ?? 1, look?.floor ?? 1);
  };
  return {
    dispose() {
      scene.onAfterRenderTargetsRenderObservable.remove(observer);
      camera.detachPostProcess(composite);
      composite.dispose(camera);
      pass.dispose();
      renderer.dispose();
      target.dispose();
    },
  };
}
