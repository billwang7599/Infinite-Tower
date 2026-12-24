/**
 * The cloud pass: clouds drawn into a small texture from the camera each frame (a share of the screen's resolution,
 * by tier), which the sky dome lays over itself. Skipped while the view sees no sky (the overworld looking down).
 */
import { cloudsHeldAt } from "../post/lightOff.js";
import type { Camera } from "@babylonjs/core/Cameras/camera.js";
import { Constants } from "@babylonjs/core/Engines/constants.js";
import { ProceduralTexture } from "@babylonjs/core/Materials/Textures/Procedurals/proceduralTexture.js";
import { RawTexture } from "@babylonjs/core/Materials/Textures/rawTexture.js";
import { RawTexture3D } from "@babylonjs/core/Materials/Textures/rawTexture3D.js";
import { Texture } from "@babylonjs/core/Materials/Textures/texture.js";
import { Effect } from "@babylonjs/core/Materials/effect.js";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import { Matrix, Vector2, Vector3, Vector4 } from "@babylonjs/core/Maths/math.vector.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { CLOUD_MAP_M, CLOUD_WIND } from "./cloudField.js";
import { LAYERED_SHADER, marchedShader } from "./cloudShaders.js";
import { tilingNoise2d, tilingNoise3d } from "./noise.js";
import type { SkyCost } from "./tiers.js";

export const COVER_MAP = { px: 256, cells: 5, octaves: 5, seed: 1931 };
const DETAIL = { px: 32, cells: 3, octaves: 3, seed: 77 };

let coverPixels: Uint8Array | undefined;
export const coverMapPixels = () => (coverPixels ??= tilingNoise2d(COVER_MAP.px, COVER_MAP.cells, COVER_MAP.octaves,
  COVER_MAP.seed));

export function coverTexture(scene: Scene): Texture {
  const tex = RawTexture.CreateRTexture(coverMapPixels(), COVER_MAP.px, COVER_MAP.px, scene, true, false,
    Texture.TRILINEAR_SAMPLINGMODE, Constants.TEXTURETYPE_UNSIGNED_BYTE);
  tex.wrapU = tex.wrapV = Texture.WRAP_ADDRESSMODE;
  return tex;
}

function detailTexture(scene: Scene): RawTexture3D {
  const tex = new RawTexture3D(tilingNoise3d(DETAIL.px, DETAIL.cells, DETAIL.octaves, DETAIL.seed), DETAIL.px, DETAIL.px,
    DETAIL.px, Constants.TEXTUREFORMAT_R, scene, false, false, Texture.BILINEAR_SAMPLINGMODE,
    Constants.TEXTURETYPE_UNSIGNED_BYTE);
  tex.wrapU = tex.wrapV = tex.wrapR = Texture.WRAP_ADDRESSMODE;
  return tex;
}

/** The wind's drift as the cover map's offset, kept within one tile so it never loses precision. */
export function cloudDrift(nowMs: number, out: Vector2): Vector2 {
  const s = cloudsHeldAt ?? nowMs / 1000;
  const wrap = (v: number) => v - Math.floor(v);
  return out.set(wrap((-CLOUD_WIND.x * s) / CLOUD_MAP_M), wrap((-CLOUD_WIND.z * s) / CLOUD_MAP_M));
}

/** True when a ray through the top of the view climbs above the horizon. */
export function seesSky(camera: Camera): boolean {
  const m = camera.getWorldMatrix().m, t = Math.tan(camera.fov / 2);
  // The view's up and forward in the world; the top edge's ray is forward + up × tan.
  return m[9]! + m[5]! * t > -0.02;
}

export interface CloudFrame {
  shape: [number, number, number, number];
  lit: readonly [number, number, number];
  shade: readonly [number, number, number];
  toLight: Vector3;
  lightColor: Color3;
  skyTop: Color3;
  skyLow: Color3;
}

export interface CloudPass {
  /** Null until the first frame. */
  texture: ProceduralTexture | null;
  cover: Texture;
  frame(nowMs: number, camera: Camera, f: CloudFrame): void;
  dispose(): void;
}

/** `cost.scale` is read every frame, so a tier change mid-scene only resizes the pass. */
export function createCloudPass(scene: Scene, cost: SkyCost, cover: Texture): CloudPass | null {
  // The pass needs WebGL2 (3D textures); a test's null engine goes without.
  if (cost.clouds === "none" || scene.getEngine().version < 2) return null;
  const name = cost.clouds === "layered" ? "skyCloudsLayered" : `skyCloudsMarched${cost.steps}x${cost.lightSteps}`;
  Effect.ShadersStore[`${name}FragmentShader`] ??= cost.clouds === "layered"
    ? LAYERED_SHADER : marchedShader(cost.steps, cost.lightSteps);
  const engine = scene.getEngine();
  const size = () => ({ width: Math.max(16, Math.round(engine.getRenderWidth() * cost.scale)),
    height: Math.max(16, Math.round(engine.getRenderHeight() * cost.scale)) });
  const detail = detailTexture(scene);
  let shownSize = size();
  const make = () => {
    const t = new ProceduralTexture(name, shownSize, name, scene, null, false, false, Constants.TEXTURETYPE_HALF_FLOAT);
    t.wrapU = t.wrapV = Texture.CLAMP_ADDRESSMODE;
    t.refreshRate = 1;
    t.setTexture("cloudMap", cover);
    t.setTexture("cloudDetail", detail);
    return t;
  };
  // Made on the first frame, with that frame's uniforms.
  let texture: ProceduralTexture | null = null;
  const drift = new Vector2(), turn = new Matrix(), tan = new Vector2(), shape = new Vector4(), eye = new Vector3();
  const lit = new Color3(), shade = new Color3();
  const pass: CloudPass = {
    texture, cover,
    frame(nowMs, camera, f) {
      const want = size();
      if (!texture || want.width !== shownSize.width || want.height !== shownSize.height) {
        shownSize = want;
        texture?.dispose();
        pass.texture = texture = make();
      }
      // Set even while skipped: the shader is built from the uniforms set before its first draw.
      const t = texture!;
      t.isEnabled = seesSky(camera);
      turn.copyFrom(camera.getWorldMatrix()).setTranslationFromFloats(0, 0, 0);
      const tanY = Math.tan(camera.fov / 2);
      t.setMatrix("eyeTurn", turn);
      t.setVector2("tanHalf", tan.set(tanY * engine.getAspectRatio(camera), tanY));
      t.setVector3("eye", eye.copyFrom(camera.globalPosition));
      t.setVector2("cloudDrift", cloudDrift(nowMs, drift));
      t.setFloat("cloudChurn", (nowMs / 1000 * CLOUD_WIND.churnPerSec) % 1);
      t.setVector4("cloudShape", shape.set(...f.shape));
      t.setVector3("toLight", f.toLight);
      t.setColor3("lightColor", f.lightColor);
      t.setColor3("skyTop", f.skyTop);
      t.setColor3("skyLow", f.skyLow);
      t.setColor3("litTint", lit.set(...f.lit));
      t.setColor3("shadeTint", shade.set(...f.shade));
    },
    dispose() {
      texture?.dispose();
      detail.dispose();
    },
  };
  return pass;
}
