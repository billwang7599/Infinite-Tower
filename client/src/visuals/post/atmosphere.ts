/**
 * A scene's air, kept in step with the quality tier: every frame it works out the air (air.ts) for the materials'
 * fog (airFog.ts, medium and up, no extra pass), and on high and ultra marches light shafts through the sun's shadow
 * map at half size (atmosphereShader.ts), laid over the scene before bloom and tone mapping.
 * A step down only stops drawing and changes sizes and uniforms; the shaft pass is made at the scene's start (or when
 * the player picks a higher tier), so no shader compiles mid-fight. Nothing is allocated per frame.
 */
import type { Camera } from "@babylonjs/core/Cameras/camera.js";
import { Constants } from "@babylonjs/core/Engines/constants.js";
import type { DirectionalLight } from "@babylonjs/core/Lights/directionalLight.js";
import type { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator.js";
import { EffectRenderer, EffectWrapper } from "@babylonjs/core/Materials/effectRenderer.js";
import { ThinRenderTargetTexture } from "@babylonjs/core/Materials/Textures/thinRenderTargetTexture.js";
import type { RenderTargetTexture } from "@babylonjs/core/Materials/Textures/renderTargetTexture.js";
import type { ThinTexture } from "@babylonjs/core/Materials/Textures/thinTexture.js";
import { Matrix } from "@babylonjs/core/Maths/math.vector.js";
import { PostProcess } from "@babylonjs/core/PostProcesses/postProcess.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { quality, type QualityTier } from "../quality.js";
import { updateAir, type AirSettings } from "./air.js";
import { airState, setAir, type AirState } from "./airFog.js";
import { MAX_SHAFT_STEPS } from "./atmosphereShader.js";
import { ATMOSPHERE } from "./scatter.js";
import { exposeScene, lightOff } from "./lightOff.js";
import { AO, buildAo, type AoPass } from "./ao.js";
import { WATER_TIERS } from "../water/tiers.js";
import { buildSceneCopy, type SceneCopy } from "./sceneCopy.js";
import { sunShadowsFor } from "./shadows.js";

/** Where the camera's depth comes from: view-space z in metres, 0 where nothing was drawn (the sky). */
export type DepthSource = () => ThinTexture | null;

interface Shafts { dispose(): void }

export function atmosphere(scene: Scene, camera: Camera, settings: AirSettings, depth: (on: boolean) => DepthSource):
void {
  const air = airState();
  setAir(scene, air);
  exposeScene(scene);
  let tier = quality.tier();
  let shafts: Shafts | null = null;
  let ao: AoPass | null = null;
  let copy: SceneCopy | null = null;
  let source: DepthSource | null = null;
  const fit = (next: QualityTier) => {
    tier = next;
    const wantShafts = ATMOSPHERE[next].shaftSteps > 0, wantAo = AO[next] !== null && !lightOff("ao");
    const reflectM = lightOff("mirror") ? 0 : WATER_TIERS[next].reflectM, wantCopy = reflectM > 0 && wantShafts;
    if (!wantShafts && shafts) {
      shafts.dispose();
      shafts = null;
    }
    if (!wantAo && ao) {
      ao.dispose();
      ao = null;
    }
    if (!wantCopy && copy) {
      copy.dispose();
      copy = null;
    }
    if (!wantShafts && !wantAo && source) {
      depth(false);
      source = null;
    }
    if ((wantShafts || wantAo) && !source) source = depth(true);
    if (wantShafts && !shafts) shafts = buildShafts(scene, camera, air, settings, () => tier, source!);
    // Made after the shafts and put in front of them: the shade lies on the surfaces, under the lit air.
    if (wantAo && !ao) ao = buildAo(scene, camera, () => tier, source!);
    if (wantCopy) (copy ??= buildSceneCopy(scene, camera, source!)).reachM = reflectM;
  };
  fit(tier);
  sunShadowsFor(scene, tier, settings.shadowEdge);
  const off = quality.onChange(fit);
  const observer = scene.onBeforeRenderObservable.add(() => {
    const body = scene.getLightByName("sky-body") as DirectionalLight | null;
    air.strength = body && ATMOSPHERE[tier].on && scene.activeCamera === camera ? 1 : 0;
    air.beamsReachM = ATMOSPHERE[tier].reachM;
    air.beams = ATMOSPHERE[tier].shaftSteps > 0 ? settings.shafts - 1 : 0;
    if (air.strength > 0) updateAir(scene, camera, body!, settings, air);
  });
  scene.onDisposeObservable.addOnce(() => {
    off();
    scene.onBeforeRenderObservable.remove(observer);
    shafts?.dispose();
    ao?.dispose();
    copy?.dispose();
  });
}

const SHAFT_UNIFORMS = [
  "depthSize", "invView", "lightMatrix", "frustum", "eye", "toLight", "lightColor", "air", "march", "clearM",
];

function buildShafts(scene: Scene, camera: Camera, air: AirState, settings: AirSettings, tier: () => QualityTier,
  depthOf: DepthSource): Shafts {
  const engine = scene.getEngine();
  const size = () => {
    const share = ATMOSPHERE[tier()].resolution;
    return {
      width: Math.max(1, Math.round(engine.getRenderWidth() * share)),
      height: Math.max(1, Math.round(engine.getRenderHeight() * share)),
    };
  };
  let { width, height } = size();
  const target = new ThinRenderTargetTexture(engine, { width, height }, {
    generateMipMaps: false, generateDepthBuffer: false, type: Constants.TEXTURETYPE_HALF_FLOAT,
    samplingMode: Constants.TEXTURE_BILINEAR_SAMPLINGMODE, format: Constants.TEXTUREFORMAT_RGBA,
  });
  target.wrapU = target.wrapV = Constants.TEXTURE_CLAMP_ADDRESSMODE;
  const pass = new EffectWrapper({
    engine, name: "atmo-shafts", fragmentShader: "atmoShafts", useShaderStore: true,
    uniformNames: SHAFT_UNIFORMS, samplerNames: ["depthSampler", "shadowSampler"],
    defines: [`#define MAX_STEPS ${MAX_SHAFT_STEPS}`],
  });
  const renderer = new EffectRenderer(engine);
  const invView = new Matrix();
  let drawn = false;
  // What this frame's draw binds, handed to onApply (Babylon applies the effect, then asks for its uniforms).
  const frame = { depth: null as ThinTexture | null, map: null as RenderTargetTexture | null,
    lightMatrix: Matrix.Identity(), steps: 0, reachM: 0 };
  pass.onApplyObservable.add(() => {
    const fx = pass.effect;
    camera.getViewMatrix().invertToRef(invView);
    const tanHalf = Math.tan(camera.fov / 2), aspect = engine.getRenderWidth() / engine.getRenderHeight();
    const d = frame.depth!.getSize();
    fx.setTexture("depthSampler", frame.depth);
    fx.setFloat2("depthSize", d.width, d.height);
    fx.setMatrix("invView", invView);
    fx.setFloat2("frustum", tanHalf * aspect, tanHalf);
    fx.setVector3("eye", air.eye);
    fx.setVector3("toLight", air.toLight);
    fx.setColor3("lightColor", air.light);
    fx.setFloat4("air", air.density, air.falloffM, air.baseY, air.sunGain);
    fx.setFloat3("march", frame.steps, frame.reachM, settings.shafts);
    fx.setFloat("clearM", air.clearM);
    fx.setDepthStencilTexture("shadowSampler", frame.map);
    fx.setMatrix("lightMatrix", frame.lightMatrix);
  });

  const draw = () => {
    drawn = false;
    const cost = ATMOSPHERE[tier()];
    if (air.strength <= 0 || cost.shaftSteps <= 0 || !pass.effect.isReady()) return;
    const depth = depthOf();
    const body = scene.getLightByName("sky-body") as DirectionalLight | null;
    const shadows = body?.getShadowGenerator() as ShadowGenerator | null;
    const map = shadows?.getShadowMap();
    if (!depth || !shadows || !map || !body?.shadowEnabled) return;
    const now = size();
    if (now.width !== width || now.height !== height) {
      ({ width, height } = now);
      target.resize(now);
    }
    frame.depth = depth;
    frame.map = map;
    frame.lightMatrix = shadows.getTransformMatrix();
    frame.steps = cost.shaftSteps;
    frame.reachM = cost.reachM;
    renderer.render(pass, target);
    drawn = true;
  };
  // After the shadow map and depth are drawn, before the scene is.
  const observer = scene.onAfterRenderTargetsRenderObservable.add(() => {
    if (scene.activeCamera === camera) draw();
  });

  const composite = new PostProcess(
    "atmo-composite", "atmoComposite", ["shaftTexel", "strength"], ["shaftSampler"], 1, null,
    Constants.TEXTURE_BILINEAR_SAMPLINGMODE, engine, false, undefined, Constants.TEXTURETYPE_HALF_FLOAT,
  );
  // First on the camera, where the pipeline's rebuilds can't move it: the scene is drawn into its input in HDR, and
  // bloom and the grade come after.
  camera.attachPostProcess(composite, 0);
  composite.onApply = (fx) => {
    fx.setTexture("shaftSampler", target);
    fx.setFloat2("shaftTexel", 1 / width, 1 / height);
    fx.setFloat("strength", drawn ? 1 : 0);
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
