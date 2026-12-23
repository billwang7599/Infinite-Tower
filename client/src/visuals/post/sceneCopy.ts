/**
 * After each frame, a half-size copy of the lit scene before tone mapping (the first post process's input), for the
 * water to reflect next frame (screenShare.ts). Made with the scene (or when the player picks a higher tier), never
 * mid-fight; nothing is allocated per frame.
 */
import type { Camera } from "@babylonjs/core/Cameras/camera.js";
import { Constants } from "@babylonjs/core/Engines/constants.js";
import { EffectRenderer, EffectWrapper } from "@babylonjs/core/Materials/effectRenderer.js";
import { Effect } from "@babylonjs/core/Materials/effect.js";
import { ThinRenderTargetTexture } from "@babylonjs/core/Materials/Textures/thinRenderTargetTexture.js";
import type { PostProcess } from "@babylonjs/core/PostProcesses/postProcess.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { DepthSource } from "./atmosphere.js";
import { SCREEN } from "./screenShare.js";

Effect.ShadersStore["sceneCopyFragmentShader"] = `
precision highp float;
varying vec2 vUV;
uniform sampler2D sceneSampler;
void main(void) { gl_FragColor = vec4(texture2D(sceneSampler, vUV).rgb, 1.0); }`;

export interface SceneCopy {
  /** How far the water marches its reflections, m (the tier's). */
  reachM: number;
  dispose(): void;
}

export function buildSceneCopy(scene: Scene, camera: Camera, depthOf: DepthSource): SceneCopy {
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
    engine, name: "scene-copy", fragmentShader: "sceneCopy", useShaderStore: true, samplerNames: ["sceneSampler"],
  });
  const renderer = new EffectRenderer(engine);
  let first: PostProcess | null = null;
  pass.onApplyObservable.add(() => pass.effect.setTextureFromPostProcess("sceneSampler", first));
  const observer = scene.onAfterRenderObservable.add(() => {
    if (scene.activeCamera !== camera || !pass.effect.isReady()) return;
    first = camera._postProcesses.find((p) => !!p) ?? null;
    if (!first?.inputTexture) return;
    const now = size();
    if (now.width !== width || now.height !== height) {
      ({ width, height } = now);
      target.resize(now);
    }
    renderer.render(pass, target);
    SCREEN.colour = target;
    SCREEN.scene = scene;
    SCREEN.depthOf = depthOf;
    SCREEN.reachM = copy.reachM;
    SCREEN.lastViewProjection.copyFrom(scene.getTransformMatrix());
  });
  const copy: SceneCopy = {
    reachM: 0,
    dispose() {
      scene.onAfterRenderObservable.remove(observer);
      if (SCREEN.scene === scene) Object.assign(SCREEN, { scene: null, colour: null, depthOf: null, reachM: 0 });
      pass.dispose();
      renderer.dispose();
      target.dispose();
    },
  };
  return copy;
}
