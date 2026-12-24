/**
 * The clouds' picture of the whole sky, baked a strip a frame (cloudBake.ts) and laid over the dome (dome.ts). Baked
 * for the sky, not the view: turning the camera costs nothing, and it's as sharp looking up as looking level.
 */
import { cloudsHeldAt } from "../post/lightOff.js";
import { Constants } from "@babylonjs/core/Engines/constants.js";
import { EffectRenderer, EffectWrapper } from "@babylonjs/core/Materials/effectRenderer.js";
import { RawTexture } from "@babylonjs/core/Materials/Textures/rawTexture.js";
import { RawTexture3D } from "@babylonjs/core/Materials/Textures/rawTexture3D.js";
import { RenderTargetTexture } from "@babylonjs/core/Materials/Textures/renderTargetTexture.js";
import { Texture } from "@babylonjs/core/Materials/Textures/texture.js";
import { Vector2, Vector4 } from "@babylonjs/core/Maths/math.vector.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { Vec3 } from "@infinite-tower/shared";
import { bakeShift, bakeStale, stripRows, type BakeStart } from "./cloudBake.js";
import { CLOUD_MAP_M, CLOUD_WIND } from "./cloudField.js";
import { bakeShader } from "./cloudShaders.js";
import { tilingNoise2d, tilingPuffs3d } from "./noise.js";
import type { SkyCost } from "./tiers.js";

export const COVER_MAP = { px: 256, cells: 5, octaves: 5, seed: 1931 };
const PUFFS = { px: 48, cells: 4, octaves: 2, seed: 77 };

let coverPixels: Uint8Array | undefined;
export const coverMapPixels = () => (coverPixels ??= tilingNoise2d(COVER_MAP.px, COVER_MAP.cells, COVER_MAP.octaves,
  COVER_MAP.seed));

export function coverTexture(scene: Scene): Texture {
  const tex = RawTexture.CreateRTexture(coverMapPixels(), COVER_MAP.px, COVER_MAP.px, scene, true, false,
    Texture.TRILINEAR_SAMPLINGMODE, Constants.TEXTURETYPE_UNSIGNED_BYTE);
  tex.wrapU = tex.wrapV = Texture.WRAP_ADDRESSMODE;
  return tex;
}

let puffPixels: Uint8Array | undefined;

function puffsTexture(scene: Scene): RawTexture3D {
  const { px } = PUFFS;
  puffPixels ??= tilingPuffs3d(px, PUFFS.cells, PUFFS.octaves, PUFFS.seed);
  const tex = new RawTexture3D(puffPixels, px, px, px, Constants.TEXTUREFORMAT_R, scene, false, false,
    Texture.BILINEAR_SAMPLINGMODE, Constants.TEXTURETYPE_UNSIGNED_BYTE);
  tex.wrapU = tex.wrapV = tex.wrapR = Texture.WRAP_ADDRESSMODE;
  return tex;
}

const secondsAt = (nowMs: number) => cloudsHeldAt ?? nowMs / 1000;

/** The wind's drift as the cover map's offset, kept within one tile so it never loses precision. */
export function cloudDrift(nowMs: number, out: Vector2): Vector2 {
  const s = secondsAt(nowMs);
  const wrap = (v: number) => v - Math.floor(v);
  return out.set(wrap((-CLOUD_WIND.x * s) / CLOUD_MAP_M), wrap((-CLOUD_WIND.z * s) / CLOUD_MAP_M));
}

/** The clouds to lay over the dome this frame: two bakes, and how to draw them (cloudShaders.ts, BAKED_CLOUDS_GLSL). */
export interface BakedClouds {
  were: RenderTargetTexture;
  are: RenderTargetTexture;
  shift: Vector4;
  /** x: how far eased into the newer bake; y: how much of the clouds shows. */
  blend: Vector2;
}

export interface CloudPass {
  /** Null until the first bake. */
  baked: BakedClouds | null;
  frame(nowMs: number, eye: Vec3, shape: BakeStart["shape"], toLight: Vec3): void;
  dispose(): void;
}

const UNIFORMS = ["cloudShape", "cloudDrift", "cloudChurn", "eye", "toLight"], SAMPLERS = ["cloudMap", "cloudPuffs"];
/** The first clouds ease in over this many frames, if the shader was still building when the place came into view. */
const FADE_IN_FRAMES = 20;

export function createCloudPass(scene: Scene, cost: SkyCost, cover: Texture): CloudPass | null {
  // The pass needs WebGL2 (3D textures); a test's null engine goes without.
  if (cost.clouds === "none" || scene.getEngine().version < 2) return null;
  const engine = scene.getEngine(), px = cost.mapPx, puffs = puffsTexture(scene);
  const renderer = new EffectRenderer(engine);
  const wrapper = new EffectWrapper({
    engine, name: "skyCloudBake", fragmentShader: bakeShader(cost.steps, cost.lightSteps),
    uniformNames: UNIFORMS, samplerNames: SAMPLERS,
  });
  const sheet = (i: number) => {
    const t = new RenderTargetTexture(`sky-clouds-${i}`, px, scene, {
      generateMipMaps: false, generateDepthBuffer: false, type: Constants.TEXTURETYPE_UNSIGNED_BYTE,
      samplingMode: Texture.BILINEAR_SAMPLINGMODE,
    });
    t.wrapU = t.wrapV = Texture.CLAMP_ADDRESSMODE;
    return t;
  };
  let [were, are, next] = [sheet(0), sheet(1), sheet(2)];
  let wereAt: BakeStart | null = null, areAt: BakeStart | null = null, nextAt: BakeStart | null = null;
  /** `alone`: just baked all at once, so there's no older one to ease from. */
  let strip = 0, shown = 0, alone = true;
  const drift = new Vector2();

  /** Rows of one sheet, for the sky as it was at `start`. */
  const bake = (to: RenderTargetTexture, start: BakeStart, from: number, count: number) => {
    renderer.saveStates();
    engine.bindFramebuffer(to.renderTarget!);
    renderer.setViewport();
    engine.enableScissor(0, from, px, count);
    renderer.applyEffectWrapper(wrapper);
    const e = wrapper.effect;
    e.setTexture("cloudMap", cover);
    e.setTexture("cloudPuffs", puffs);
    e.setFloat4("cloudShape", ...(start.shape as [number, number, number, number]));
    cloudDrift(start.sec * 1000, drift);
    e.setVector2("cloudDrift", drift);
    e.setFloat("cloudChurn", (start.sec * CLOUD_WIND.churnPerSec) % 1);
    e.setFloat3("eye", start.eye.x, 0, start.eye.z);
    e.setFloat3("toLight", start.toLight.x, start.toLight.y, start.toLight.z);
    renderer.draw();
    engine.disableScissor();
    engine.unBindFramebuffer(to.renderTarget!);
    renderer.restoreStates();
  };

  const shift = new Vector4(), blend = new Vector2();
  const pass: CloudPass = {
    baked: null,
    frame(nowMs, eye, shape, toLight) {
      if (!wrapper.effect.isReady() || !cover.isReady() || !puffs.isReady()) return;
      const now: BakeStart = {
        sec: secondsAt(nowMs), eye: { x: eye.x, z: eye.z }, shape: [...shape] as unknown as BakeStart["shape"],
        toLight: { x: toLight.x, y: toLight.y, z: toLight.z },
      };
      if (!areAt || !wereAt || bakeStale(areAt, now)) {
        // All of it at once: the first, or the last is no use here.
        bake(are, now, 0, px);
        wereAt = areAt = now;
        alone = true;
        nextAt = null;
        strip = 0;
      } else {
        nextAt ??= now;
        const { from, count } = stripRows(strip, cost.strips, px);
        bake(next, nextAt, from, count);
        if (++strip === cost.strips) {
          [were, are, next] = [are, next, were];
          [wereAt, areAt, nextAt] = [areAt, nextAt, null];
          alone = false;
          strip = 0;
        }
      }
      shown = Math.min(1, shown + 1 / FADE_IN_FRAMES);
      const a = bakeShift(wereAt, now.sec, now.eye), b = bakeShift(areAt, now.sec, now.eye);
      shift.set(a.x, a.z, b.x, b.z);
      blend.set(alone ? 1 : strip / cost.strips, shown);
      pass.baked = { were, are, shift, blend };
    },
    dispose() {
      for (const t of [were, are, next]) t.dispose();
      wrapper.dispose();
      renderer.dispose();
      puffs.dispose();
    },
  };
  return pass;
}
