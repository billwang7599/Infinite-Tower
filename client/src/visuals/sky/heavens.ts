/**
 * The sky above medium quality and the clouds everywhere: the rich dome, the baked clouds, the clouds' shadows, and the
 * sky colour other shaders share (skyColor.ts). The shaders are chosen when the scene is made; a tier change after
 * that only turns clouds and shadows off by uniform (no shader is rebuilt mid-fight).
 */
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import { Matrix, Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { smoothstep, type Vec3 } from "@infinite-tower/shared";
import { highSun } from "../mood/noon.js";
import { airOf } from "../post/airFog.js";
import { quality, type QualityTier } from "../quality.js";
import { cloudShape } from "./cloudField.js";
import { CLOUD_LOOKS, cloudLookFor, type CloudLook } from "./cloudLook.js";
import { cloudDrift, coverTexture, createCloudPass } from "./clouds.js";
import { aimShadows, cloudShadeAt, cloudShadowState, shadeWithClouds } from "./cloudShadow.js";
import { sunHeightAt } from "./daylight.js";
import { createDome, type Dome, type DomeColors } from "./dome.js";
import type { SkyColorUniforms } from "./skyColor.js";
import { SKY_TIERS, skyTierFrom, tunedCost, type SkyCost, type SkyTier } from "./tiers.js";
import type { SkyLook } from "./sky.js";
import { cloudShadowStrength } from "./shadowStrength.js";

/** The stars turn round a pole this far from straight up, once a day. */
const STAR_POLE = new Vector3(0, Math.cos(0.7), Math.sin(0.7));
/** The moon's light on clouds, × its colour, against the sun's. */
const MOON_ON_CLOUDS = 0.22;
/** How far toward grey the sky overhead is for water to mirror, by day. */
const MIRRORED_GREY = 0.55;
/** × the sun's colour and strength on the clouds. */
const SUN_ON_CLOUDS = 0.75;
/** × the sunlight on clouds once the sun is low, eased in between these heights (degrees). */
const GILT = new Color3(1.12, 0.78, 0.5), GILDED_DEG = [6, 26] as const;
/** × the ground's coordinates for clouds' shadows: an arena is in metres under its own sky; the overworld (no `floor`)
 * is seen from high up, a few dozen tiles across, so its shadows come smaller and slower to pass in patches. */
const SHADOW_SCALE = { arena: 3, overworld: 6 };

export interface HeavensFrame {
  look: SkyLook;
  fraction: number;
  sun: Vec3;
  moon: Vec3;
  /** The sun or moon lighting the ground, and how strongly (0..1). */
  direct: { body: "sun" | "moon"; toLight: Vec3; strength: number };
  colors: DomeColors;
  sunDisc: number;
  moonDisc: number;
  /** × the exposure by day (mood/noon.ts), which the sky gives back. */
  open: number;
}

export interface Heavens {
  /** Whether this dome draws its own sun and moon (the old disc meshes stand down). */
  readonly rich: boolean;
  frame(nowMs: number, f: HeavensFrame): void;
  /** × a sprite's tint where it stands: under a cloud's shadow, darker. */
  shadeAt(at: Vec3): number;
  /** Every lit material: shaded by the clouds. */
  addMaterial(material: StandardMaterial): void;
  readonly colorUniforms: SkyColorUniforms;
}

/** Dev pictures: `?clouds=0.8` forces the cover. */
const coverOverride = (() => {
  if (typeof location === "undefined" || !import.meta.env?.DEV) return null;
  const v = Number(new URLSearchParams(location.search).get("clouds") ?? NaN);
  return Number.isFinite(v) ? v : null;
})();

/** Dev servers only: `?sky=<tier>` overrides the game's tier for pictures. */
const devSearch = typeof location === "undefined" || !import.meta.env?.DEV ? "" : location.search;
const tierNow = (): SkyTier => skyTierFrom(devSearch, quality.tier() as QualityTier);

export function createHeavens(scene: Scene): Heavens {
  const built = tierNow();
  // Dev pictures reach the scenes through this (a look-up shot turns the camera).
  if (import.meta.env?.DEV) ((globalThis as { __skyScenes?: Scene[] }).__skyScenes ??= []).push(scene);
  const cost: SkyCost = import.meta.env?.DEV ? tunedCost(location.search, SKY_TIERS[built]) : { ...SKY_TIERS[built] };
  let cloudsOn = cost.clouds !== "none", shadowsOn = cost.shadows;
  const rich = cost.clouds !== "none";
  const dome: Dome = createDome(scene, rich);
  const cover = coverTexture(scene);
  const pass = createCloudPass(scene, cost, cover);
  const shadows = cloudShadowState(cover);
  // Every new material takes the clouds' shadow before it first compiles (no rebuild mid-fight).
  const added = SKY_TIERS[built].shadows
    ? scene.onNewMaterialAddedObservable.add((m) => { if (m instanceof StandardMaterial) shadeWithClouds(m, shadows); })
    : null;
  const off = quality.onChange(() => {
    const now = SKY_TIERS[tierNow()];
    cloudsOn = rich && now.clouds !== "none";
    shadowsOn = SKY_TIERS[built].shadows && now.shadows;
  });
  scene.onDisposeObservable.addOnce(() => {
    off();
    added?.remove();
    pass?.dispose();
    cover.dispose();
    dome.dispose();
  });

  let clouds: CloudLook = CLOUD_LOOKS.meadow;
  const seen = { r: -1, g: -1, b: -1, fog: -1 };
  const lightColor = new Color3(), toLight = new Vector3(), starTurn = new Matrix(), sunV = new Vector3();
  const zenith = new Color3(), horizon = new Color3(), mirrored = new Color3(), tmp = new Color3(), white = new Color3(1, 1, 1);
  const painted: DomeColors = { horizon, zenith, toSun: sunV, glow: new Color3(), night: 0 };
  let shape = cloudShape(CLOUD_LOOKS.meadow);
  const cloudLight = new Color3();
  const colorUniforms: SkyColorUniforms = {
    horizon, zenith: mirrored, toSun: sunV, glow: new Color3(), night: 0, cloudShape: shadows.shape, cloudDrift: shadows.drift,
    cloudLit: new Color3(), cloudShade: new Color3(), lightColor, toLight, cloudMap: cover,
  };
  let latest: { nowMs: number; f: HeavensFrame } | null = null;

  // Painted just before drawing, so the horizon is the fog's colour whoever set it this frame.
  scene.onBeforeRenderObservable.add(() => {
    if (!latest) return;
    const { nowMs, f } = latest;
    // The zenith keeps its share of the horizon's colour, so a fog tinted elsewhere tints the whole sky alike.
    const h = f.colors.horizon, z = f.colors.zenith, fog = scene.fogColor;
    // What the fog has given back of the opened exposure already, and the rest.
    const rest = f.open ** (1 / 2.2 - 1);
    fog.scaleToRef(rest, horizon);
    zenith.set(z.r * horizon.r / Math.max(h.r, 1e-4), z.g * horizon.g / Math.max(h.g, 1e-4), z.b * horizon.b / Math.max(h.b, 1e-4));
    // Water mixes the sky with itself in gamma space, as the fog's colour is: the zenith in the same terms, and greyer,
    // since that mixing deepens a blue and made ponds seen from above one flat royal blue.
    zenith.scaleToRef(1 / rest, mirrored);
    const grey = 0.25 * mirrored.r + 0.5 * mirrored.g + 0.25 * mirrored.b, k = MIRRORED_GREY * (1 - f.colors.night);
    mirrored.set(mirrored.r + (grey - mirrored.r) * k, mirrored.g + (grey - mirrored.g) * k, mirrored.b + (grey - mirrored.b) * k);
    painted.toSun = f.colors.toSun;
    f.colors.glow.scaleToRef(1 / f.open, painted.glow);
    painted.night = f.colors.night;
    const colors = painted;
    const camera = scene.activeCamera;
    if (pass && camera && cloudsOn) pass.frame(nowMs, camera.globalPosition, shape, toLight);
    const baked = cloudsOn ? pass?.baked : null;
    dome.paint(colors, rich ? {
      toMoon: f.moon, sunDisc: f.sunDisc, moonDisc: f.moonDisc, timeSec: (nowMs / 1000) % 3600, starTurn, air: airOf(scene),
      cloudMap: cover, clouds: baked ? {
        baked, light: lightColor.multiplyToRef(colorUniforms.cloudLit, cloudLight), shade: colorUniforms.cloudShade,
        toLight, baseM: shape[1],
      } : null,
    } : undefined);
  });

  return {
    rich,
    frame(nowMs, f) {
      latest = { nowMs, f };
      const { look } = f;
      if (look.sky.r !== seen.r || look.sky.g !== seen.g || look.sky.b !== seen.b || look.fogDensity !== seen.fog) {
        clouds = cloudLookFor(look);
        Object.assign(seen, { r: look.sky.r, g: look.sky.g, b: look.sky.b, fog: look.fogDensity });
      }
      shape = cloudShape(clouds, coverOverride);
      shadows.shape.set(...shape);
      cloudDrift(nowMs, shadows.drift);
      colorUniforms.cloudLit.set(...clouds.lit);
      colorUniforms.cloudShade.set(...clouds.shade);
      // Lit by the sun by day, faintly by the moon at night.
      const byDay = f.direct.body === "sun";
      const lightDir = byDay ? f.sun : f.moon;
      toLight.set(lightDir.x, lightDir.y, lightDir.z);
      if (byDay) look.sun.color.scaleToRef(look.sun.intensity * SUN_ON_CLOUDS * Math.max(f.direct.strength, 0.25), lightColor);
      else look.moon.color.scaleToRef(MOON_ON_CLOUDS * Math.max(f.direct.strength, 0.3), lightColor);
      if (byDay) lightColor.multiplyInPlace(f.colors.glow.addToRef(white, tmp).scaleInPlace(0.5 / f.open));
      // A low sun's light has come through so much air that it gilds the clouds, deeper than it does the ground.
      const low = byDay ? 1 - smoothstep(...GILDED_DEG, sunHeightAt(f.fraction).altDeg) : 0;
      Color3.LerpToRef(white, GILT, low, tmp);
      lightColor.multiplyInPlace(tmp);
      const shade = cloudShadowStrength({
        shadow: clouds.shadow, sunStrength: f.direct.strength, byDay, arena: !!look.floor,
        highSun: highSun(sunHeightAt(f.fraction).altDeg),
      });
      aimShadows(shadows, f.direct.toLight, shadowsOn ? shade : 0,
        look.floor ? SHADOW_SCALE.arena : SHADOW_SCALE.overworld);
      Matrix.RotationAxisToRef(STAR_POLE, f.fraction * Math.PI * 2, starTurn);
      sunV.set(f.sun.x, f.sun.y, f.sun.z);
      f.colors.glow.scaleToRef(1 / f.open, colorUniforms.glow);
      colorUniforms.night = f.colors.night;
    },
    shadeAt: (at) => cloudShadeAt(shadows, at),
    addMaterial(material) {
      if (SKY_TIERS[built].shadows && material instanceof StandardMaterial) shadeWithClouds(material, shadows);
    },
    colorUniforms,
  };
}
