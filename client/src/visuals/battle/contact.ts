/**
 * A soft, faint dark patch on the floor under each fighter, so a body reads as standing on the ground where the sun's
 * shadow starts a little off the feet. One shared shape and texture, a plain mesh per fighter faded by its own
 * material's alpha. Not instances faded by a per-instance colour: a pass that drew them without hardware instancing
 * dropped that colour, and the patches flashed fully black for a frame. It's shading only: black, round, the same for every fighter and every moment, never a tell.
 */
import { RawTexture } from "@babylonjs/core/Materials/Textures/rawTexture.js";
import { Texture } from "@babylonjs/core/Materials/Textures/texture.js";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { Vec3 } from "@infinite-tower/shared";

export const CONTACT = {
  /** × the body's footprint diameter on the ground. */
  spread: 1.5,
  /** Darkest at the middle, on the ground. */
  alpha: 0.45,
  /** Gone once the feet are this far up. */
  fadeHeightM: 0.6,
  /** How much wider it is when nearly faded (× the ground size, at the fade height). */
  growth: 0.35,
  /** Above the physics floor: clear of an arena's drawn dirt (about 1 cm up), still under the soles. */
  liftM: 0.035,
};

/** How big and dark the patch is for a body of footprint `radiusM` with its feet `heightM` above the floor. */
export function contactLook(radiusM: number, heightM: number): { diameterM: number; alpha: number } {
  const up = Math.min(Math.max(heightM / CONTACT.fadeHeightM, 0), 1), stay = 1 - up;
  return { diameterM: 2 * radiusM * CONTACT.spread * (1 + CONTACT.growth * up), alpha: CONTACT.alpha * stay * stay };
}

export interface ContactShadows {
  /** `floor`: the floor's point under the fighter; `fade`: how whole the body is drawn (0 gone, 1 whole). */
  place(key: number, floor: Vec3, radiusM: number, heightM: number, fade: number): void;
  drop(key: number): void;
  /** Whether the tier draws them now: the old sprite blob stays off while they do. */
  on(): boolean;
}

/** `on`: whether the tier draws them (Medium and up). */
export function contactShadows(scene: Scene, on: () => boolean): ContactShadows {
  let texture: RawTexture | null = null;
  const placed = new Map<number, Mesh>();

  const make = (key: number): Mesh => {
    const mesh = MeshBuilder.CreatePlane(`contact-${key}`, { size: 1 }, scene);
    mesh.rotation.x = Math.PI / 2;
    mesh.material = contactMaterial(scene, texture ??= contactTexture(scene), key);
    mesh.isPickable = false;
    mesh.receiveShadows = false;
    return mesh;
  };

  return {
    place(key, floor, radiusM, heightM, fade) {
      const look = contactLook(radiusM, heightM), alpha = look.alpha * Math.min(Math.max(fade, 0), 1);
      let mesh = placed.get(key);
      if (!on() || alpha <= 0.002) {
        mesh?.setEnabled(false);
        return;
      }
      if (!mesh) {
        mesh = make(key);
        placed.set(key, mesh);
      }
      mesh.setEnabled(true);
      mesh.position.set(floor.x, floor.y + CONTACT.liftM, floor.z);
      mesh.scaling.set(look.diameterM, look.diameterM, 1);
      mesh.material!.alpha = alpha;
    },
    drop(key) {
      const mesh = placed.get(key);
      mesh?.material?.dispose();
      mesh?.dispose();
      placed.delete(key);
    },
    on,
  };
}

function contactTexture(scene: Scene): RawTexture {
  const size = 64, pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const r = Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2) / (size / 2);
      pixels[(y * size + x) * 4 + 3] = Math.round(255 * contactFalloff(r));
    }
  }
  const texture = RawTexture.CreateRGBATexture(pixels, size, size, scene, false, false, Texture.BILINEAR_SAMPLINGMODE);
  texture.hasAlpha = true;
  texture.wrapU = texture.wrapV = Texture.CLAMP_ADDRESSMODE;
  return texture;
}

function contactMaterial(scene: Scene, texture: RawTexture, key: number): StandardMaterial {
  const m = new StandardMaterial(`contact-${key}`, scene);
  m.diffuseTexture = texture;
  m.useAlphaFromDiffuseTexture = true;
  m.disableLighting = true;
  m.diffuseColor = Color3.Black();
  m.emissiveColor = Color3.Black();
  m.specularColor = Color3.Black();
  m.backFaceCulling = false;
  m.fogEnabled = false;
  // Nearly level with the dirt, seen at a low angle: pulled toward the eye so the floor never wins the depth test.
  m.zOffset = -4;
  return m;
}

/** Darkness at `r` (0 middle, 1 rim): a smooth fall with no hard edge. */
export function contactFalloff(r: number): number {
  // Full under the feet to 40% of the radius, then easing out.
  const t = Math.min(Math.max((1 - r) / 0.6, 0), 1);
  return t * t * (3 - 2 * t);
}
