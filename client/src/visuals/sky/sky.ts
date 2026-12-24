import "./lampFalloff.js";
import { ShaderStore } from "@babylonjs/core/Engines/shaderStore.js";
import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator.js";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight.js";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight.js";
import { PointLight } from "@babylonjs/core/Lights/pointLight.js";
import type { Material } from "@babylonjs/core/Materials/material.js";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color.js";
import { Frustum } from "@babylonjs/core/Maths/math.frustum.js";
import type { Plane } from "@babylonjs/core/Maths/math.plane.js";
import { Matrix, Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh.js";
import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder.js";
import { Scene } from "@babylonjs/core/scene.js";
import { fogFragmentDeclaration } from "@babylonjs/core/Shaders/ShadersInclude/fogFragmentDeclaration.js";
import type { Vec3 } from "@infinite-tower/shared";
import { moonLightAt as moonAt, sunLightAt as sunAt } from "./bodies.js";
import { createBlobs, type Blobs, type Lighting } from "./blobs.js";
import { lightWayAt } from "./lightWay.js";
import { dayFractionAt, daylightAt, directLightAt, sunHeightAt } from "./daylight.js";
import type { CloudLook } from "./cloudLook.js";
import { farSideCasting } from "./backFaceCasters.js";
import { sunkCasting } from "./sunkCasters.js";
import { createHeavens } from "./heavens.js";
import { lightsAt, skyColorAt } from "./lights.js";
import { holdSpriteLight } from "./spriteLight.js";
import { shadesView } from "./shadowCull.js";
import { sunFrameAt } from "./sunFrame.js";
import type { SkyColorUniforms } from "./skyColor.js";
import { applyGrade, blendGrade, copyGrade, type Grade } from "../mood/grade.js";
import { dayOpening, gradeUnder } from "../mood/noon.js";
import { fireLevel } from "./fireLight.js";
import { seeThroughWhile } from "../toon/ditherPass.js";
import { LOW_SUN, sunShadowDarkness, shadowOffset } from "./lowSun.js";

export interface SkyLook {
  sky: Color3;
  fogDensity: number;
  ambient: Color3;
  skyLight: { color: Color3; ground: Color3; intensity: number };
  /** `leastShare`: a low sun's weakest channel kept at least this share of its strongest; none: SUN_LEAST_SHARE (lights.ts). */
  sun: { color: Color3; intensity: number; leastShare?: number };
  /** `nightFill`: × the sky light and ambient once the sun is down. `skyTint`: × the sky light's colour once the sun is
   * down, white for the world's moonlit blue (a pale-stone city takes a greyer night, or its paving glows blue).
   * `airTint`: × the sky's (and so the fog's) colour once the sun is down, white for the day sky simply darkened.
   * `fight`: a region's moon and night fill in its fights, where they're kept brighter than its own (foes stay readable). */
  moon: {
    color: Color3; intensity: number; nightFill: number; skyTint: Color3; airTint: Color3;
    fight?: { intensity: number; nightFill: number };
  };
  grade: Grade;
  /** × the exposure on the overworld with the sun high (mood/noon.ts); none for the grade's own all day. */
  noon?: number;
  /** × the exposure with the sun well down (mood/noon.ts), for a place too dark by night; none for the grade's own. */
  midnight?: number;
  /** The grade once the sun is down, eased into over dusk; none: the day's, all night. Its exposure is the day's. */
  nightGrade?: Grade;
  /** Clouds of its own; none: its mood's (cloudLook.ts). */
  clouds?: CloudLook;
  /** The colour of most of the ground in view (an arena's floor), so the evening's light is lifted to draw it as bright
   * as at midnight (lights.ts). */
  floor?: Color3;
}

/** `flicker`: how far its brightness wavers, as a share. */
/** `dayShare`: the share of its intensity a fire keeps in full daylight (fireLight.ts); none burns the same all day. */
export interface MapLight { at: Vec3; color: Color3; intensity: number; rangeM: number; flicker: number; dayShare?: number }

export const MAX_MAP_LIGHTS = 4;
export const SHADOW_MAP_LIGHTS = 2;
/** A map light keeps its shadows until another is this much nearer the camera, so shaders don't swap back and forth. */
export const SHADOW_SWAP_MARGIN_M = 2;
export { FILL } from "./lights.js";
const SPRITE_LIGHT = { sky: 1.3, direct: 0.7, map: 0.6 }, LOW_LIGHT = { sky: 1, map: 0.35 };
const SUN_DISC = { color: new Color3(3, 2.6, 2), radiusM: 7 };
const MOON_DISC = { color: new Color3(1.2, 1.3, 1.5), radiusM: 3.5 };
/** × the day's glow (which the lamps go by too) for the halo the sky, the clouds and the rays take. */
const HALO = 1.3;
const DISC_DISTANCE_M = 400;
const BODY_DISTANCE_M = 40;
const POINT_SHADOW_MAP_PX = 512;
/**
 * Babylon gives a material a light's shadows only while that light's shadow map has something in it, so a lamp's first
 * caster coming (or its last going) changes the shader of every material it lights, a stall of about 0.4 s in Firefox.
 * Every shadowed lamp holds this stand-in for good: empty and off, it draws nothing and casts no shadow.
 */
export const SHADOW_ANCHOR = "shadow-anchor";
const FLICKER_RAD_PER_SEC = [7.3, 13.1] as const;

export function cardYawRad(toLight: Vec3): number {
  return Math.atan2(toLight.x, toLight.z);
}

/** A see-through caster (a fighter faded out of the view's way, one dissolving) casts a shadow as faint as it's drawn. */
function seeThroughShadows(shadows: ShadowGenerator): void {
  shadows.transparencyShadow = true;
  shadows.enableSoftTransparentShadow = true;
  // A dithered fighter is drawn opaque but casts as see-through (toon/ditherPass.ts).
  seeThroughWhile(shadows.getShadowMap());
}

export function nearestLights(spots: Vec3[], camera: Vec3, count: number, current: number[]): number[] {
  const biased = spots.map((s, i) =>
    Math.hypot(s.x - camera.x, s.y - camera.y, s.z - camera.z) - (current.includes(i) ? SHADOW_SWAP_MARGIN_M : 0));
  return spots.map((_, i) => i).sort((a, b) => biased[a]! - biased[b]!).slice(0, count).sort((a, b) => a - b);
}

interface Lamp { light: PointLight; shadows: ShadowGenerator }

/**
 * Which map light each lamp holds (`holding[lamp]`, an index into the lights), so the `wanted` ones are held by the
 * first `shadowLamps` lamps, the only ones that ever cast shadows: one moving in swaps lamps with one moving out, and
 * the rest stay where they are.
 */
export function placeLamps(holding: readonly number[], shadowLamps: number, wanted: readonly number[]): number[] {
  const next = [...holding];
  const out = next.map((_, i) => i).filter((i) => i < shadowLamps && !wanted.includes(next[i]!));
  const inn = next.map((_, i) => i).filter((i) => i >= shadowLamps && wanted.includes(next[i]!));
  out.forEach((o, k) => {
    const n = inn[k];
    if (n !== undefined) [next[o], next[n]] = [next[n]!, next[o]!];
  });
  return next;
}

// A point light's shadow map renders every caster in it six times, so one that can't move into its reach is left out.
function lightReaches(def: MapLight, mesh: AbstractMesh): boolean {
  if (!mesh.isWorldMatrixFrozen) return true;
  const { minimumWorld: lo, maximumWorld: hi } = mesh.getBoundingInfo().boundingBox, { x, y, z } = def.at;
  const off = (v: number, a: number, b: number) => Math.max(a - v, 0, v - b);
  return Math.hypot(off(x, lo.x, hi.x), off(y, lo.y, hi.y), off(z, lo.z, hi.z)) <= def.rangeM;
}

export interface Sky {
  look(look: SkyLook, lights: MapLight[]): void;
  tint(look: SkyLook): void;
  /** `only`: cast by the sun or moon alone, or by that map light alone (a card turned to it). */
  castShadows(mesh: AbstractMesh, only?: "direct" | MapLight): void;
  clearShadows(): void;
  dropShadows(meshes: readonly AbstractMesh[]): void;
  /** `focus`: what the camera looks at, to fit the sun's shadows round the view (sunFrame.ts); else round every caster. */
  frame(nowMs: number, camera: Vec3, focus?: Vec3): void;
  /** The light on an unlit picture. `low`: on something lying on the ground, just what the ground there takes. */
  tintAt(at: Vec3, out: Color3, low?: boolean): Color3;
  /** Where the light at a spot comes from: a way as long as the share of it that has one (0 all sky, 1 all one lamp). */
  lightWay(at: Vec3, out: Vector3): Vector3;
  blobs(material: Material, lengthM: number, widthM: number): Blobs;
  cardYaw(): number;
  /** The halo round the sun, in HDR; black once it's well down. */
  readonly glow: { readonly toSun: Vec3; readonly color: Color3 };
  /** The sky's colour for other shaders (skyColor.ts), current every frame. */
  readonly colorUniforms: SkyColorUniforms;
}

const EXP2_FOG = "fogCoeff=1.0/pow(E,fogDistance*fogDistance*fogDensity*fogDensity);";
if (!fogFragmentDeclaration.shader.includes(EXP2_FOG)) throw new Error("Babylon's fog shader changed");
// Shaders load lazily and keep an include already in the store, so this stands for every material.
ShaderStore.IncludesShadersStore[fogFragmentDeclaration.name] = fogFragmentDeclaration.shader.replace(EXP2_FOG,
  `${EXP2_FOG}if (fogStart>0.0) fogCoeff=min(fogCoeff,(fogEnd-fogDistance)/(fogEnd-fogStart));`);

const luminance = (c: Color3) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;

export function createSky(scene: Scene): Sky {
  scene.fogMode = Scene.FOGMODE_EXP2;
  const skyLight = new HemisphericLight("sky-light", new Vector3(0, 1, 0), scene);
  // Glints come from the sun or moon only (water/), not a white sheen from the whole sky.
  skyLight.specular = Color3.Black();
  const body = new DirectionalLight("sky-body", new Vector3(0, -1, 0), scene);
  // Whether the body is the sun or the moon this frame, for a material that treats them apart (overworld/castleSun.ts).
  const bodyIs = { sun: true };
  body.metadata = bodyIs;
  const fillLight = new DirectionalLight("sky-fill", new Vector3(0, -1, 0), scene);
  fillLight.specular = Color3.Black();
  body.shadowMinZ = 1;
  body.shadowMaxZ = 90;
  const bodyShadows = new ShadowGenerator(2048, body);
  bodyShadows.usePercentageCloserFiltering = true;
  bodyShadows.filteringQuality = ShadowGenerator.QUALITY_MEDIUM;
  bodyShadows.bias = 0.0006;
  bodyShadows.normalBias = 0.02;
  // Shade keeps only the cool sky's light, so light and shadow read as two clear shapes, warm on cool; lighter as the
  // sun sets (lowSun.ts).
  bodyShadows.darkness = LOW_SUN.shade;
  seeThroughShadows(bodyShadows);
  farSideCasting(bodyShadows);
  sunkCasting(bodyShadows);
  // Only the casters whose shade can fall in view (shadowCull.ts), where the camera fits the map to the view.
  let sides: Plane[] | null = null;
  const inView: AbstractMesh[] = [];
  bodyShadows.getShadowMap()!.getCustomRenderList = (_, list, length) => {
    if (!sides || !list) return null;
    inView.length = 0;
    for (let i = 0; i < length; i++) {
      const { centerWorld, radiusWorld } = list[i]!.getBoundingInfo().boundingSphere;
      if (shadesView(sides, centerWorld, radiusWorld, direct.toLight)) inView.push(list[i]!);
    }
    return inView;
  };

  const disc = (name: string, { color, radiusM }: { color: Color3; radiusM: number }) => {
    const mesh = MeshBuilder.CreateDisc(name, { radius: radiusM, tessellation: 32 }, scene);
    const m = new StandardMaterial(name, scene);
    m.disableLighting = true;
    m.fogEnabled = false;
    m.emissiveColor = color.clone();
    mesh.material = m;
    mesh.billboardMode = Mesh.BILLBOARDMODE_ALL;
    mesh.infiniteDistance = true;
    mesh.isPickable = false;
    return { mesh, m };
  };
  const sunDisc = disc("sun-disc", SUN_DISC), moonDisc = disc("moon-disc", MOON_DISC);
  const heavens = createHeavens(scene);
  // The rich dome draws its own sun and moon.
  sunDisc.mesh.setEnabled(!heavens.rich);
  moonDisc.mesh.setEnabled(!heavens.rich);
  const glow = { toSun: sunAt(0), color: new Color3() };

  const casters = new Set<AbstractMesh>(), watched = new WeakSet<AbstractMesh>();
  let place: SkyLook | null = null;
  // Set by tint(), the overworld's: its low sun's long shadows lighten and its broad flat ground isn't striped by them
  // (lowSun.ts); an arena keeps its fighters' shadows dark and tight.
  let overworld = false;
  /** The sun's height an arena's grade was last drawn for; the overworld's is set as it's tinted. */
  let gradedAlt = NaN;
  const setGrade = (look: SkyLook, { altDeg, night }: { altDeg: number; night: number }) => {
    gradedAlt = altDeg;
    const day = gradeUnder(look, altDeg);
    applyGrade(scene.imageProcessingConfiguration,
      look.nightGrade && night > 0 ? blendGrade(copyGrade(day), look.nightGrade, night) : day);
  };
  // Kept and reused between looks: making or dropping a light makes every material in the scene check its shaders.
  const pool: Lamp[] = [];
  // A lamp's shadows are on or off for good (turning them changes every material's shader, a long stall in Firefox):
  // the nearest map lights move into the lamps that cast them instead.
  let lamps: (Lamp & { def: MapLight; index: number })[] = [];
  const anchor = new Mesh(SHADOW_ANCHOR, scene);
  anchor.setEnabled(false);
  anchor.isPickable = false;
  const anchored = (list: AbstractMesh[]) => { if (!list.includes(anchor)) list.push(anchor); };
  let shadowed: number[] = [];
  let direct = directLightAt(0);
  const lighting: Lighting = { skyBrightness: 0, direct: { toLight: direct.toLight, brightness: 0 }, lamps: [] };
  let materialCount = 0;
  const maxLights = 3 + MAX_MAP_LIGHTS;

  return {
    look(look, lights) {
      place = look;
      setGrade(look, sunHeightAt(dayFractionAt(Date.now())));
      shadowed = [];
      lamps = lights.slice(0, MAX_MAP_LIGHTS).map((def, i) => {
        let lamp = pool[i];
        if (!lamp) {
          const light = new PointLight(`map-light-${i}`, Vector3.Zero(), scene);
          light.specular = Color3.Black();
          const shadows = new ShadowGenerator(POINT_SHADOW_MAP_PX, light);
          shadows.usePoissonSampling = true;
          shadows.darkness = 0.3;
          seeThroughShadows(shadows);
          farSideCasting(shadows);
          pool.push(lamp = { light, shadows });
        }
        const { light, shadows } = lamp;
        light.position.set(def.at.x, def.at.y, def.at.z);
        light.diffuse = def.color.clone();
        light.range = def.rangeM;
        light.shadowMaxZ = def.rangeM;
        light.shadowEnabled = i < SHADOW_MAP_LIGHTS;
        light.setEnabled(true);
        shadows.getShadowMap()!.renderList!.length = 0;
        for (const mesh of casters) if (lightReaches(def, mesh)) shadows.addShadowCaster(mesh);
        anchored(shadows.getShadowMap()!.renderList!);
        return { def, index: i, ...lamp };
      });
      for (const { light } of pool.slice(lamps.length)) light.setEnabled(false);
    },

    tint(look) {
      place = look;
      overworld = true;
      setGrade(look, sunHeightAt(dayFractionAt(Date.now())));
    },

    castShadows(mesh, only) {
      if (only === "direct") bodyShadows.addShadowCaster(mesh);
      else if (only) lamps.find((l) => l.def === only)?.shadows.addShadowCaster(mesh);
      else if (!casters.has(mesh)) {
        casters.add(mesh);
        if (!watched.has(mesh)) {
          watched.add(mesh);
          mesh.onDisposeObservable.addOnce(() => casters.delete(mesh));
        }
        bodyShadows.addShadowCaster(mesh);
        for (const lamp of lamps) if (lightReaches(lamp.def, mesh)) lamp.shadows.addShadowCaster(mesh);
      }
    },

    dropShadows(meshes) {
      const gone = new Set(meshes);
      for (const m of meshes) casters.delete(m);
      for (const { shadows } of [{ shadows: bodyShadows }, ...pool]) {
        const list = shadows.getShadowMap()!.renderList!;
        let kept = 0;
        for (const m of list) if (!gone.has(m)) list[kept++] = m;
        list.length = kept;
      }
    },

    clearShadows() {
      casters.clear();
      for (const { shadows } of [{ shadows: bodyShadows }, ...lamps]) shadows.getShadowMap()!.renderList!.length = 0;
      for (const { shadows } of lamps) anchored(shadows.getShadowMap()!.renderList!);
    },

    frame(nowMs, camera, focus) {
      if (scene.materials.length !== materialCount) {
        materialCount = scene.materials.length;
        for (const m of scene.materials as Material[]) {
          if (!(m instanceof StandardMaterial)) continue;
          if (m.maxSimultaneousLights < maxLights) m.maxSimultaneousLights = maxLights;
          heavens.addMaterial(m);
        }
      }
      const fraction = dayFractionAt(nowMs);
      direct = directLightAt(fraction);
      const day = daylightAt(fraction);
      const { toLight } = direct;
      body.direction.set(-toLight.x, -toLight.y, -toLight.z);
      const lightHeight = toLight.y / Math.max(Math.hypot(toLight.x, toLight.y, toLight.z), 1e-6);
      if (overworld) {
        bodyShadows.darkness = direct.body === "sun" ? sunShadowDarkness(lightHeight) : LOW_SUN.shade;
        bodyShadows.normalBias = shadowOffset(lightHeight);
      }
      if (focus) {
        const map = bodyShadows.getShadowMap(), px = map?.getSize().width ?? 2048;
        const fit = sunFrameAt(toLight, focus, Math.hypot(camera.x - focus.x, camera.y - focus.y, camera.z - focus.z), px);
        body.autoUpdateExtends = false;
        body.position.set(fit.position.x, fit.position.y, fit.position.z);
        body.orthoLeft = body.orthoBottom = -fit.radiusM;
        body.orthoRight = body.orthoTop = fit.radiusM;
        body.shadowMinZ = fit.minZ;
        body.shadowMaxZ = fit.maxZ;
        const eye = scene.activeCamera;
        if (eye) Frustum.GetPlanesToRef(eye.getViewMatrix(true).multiply(eye.getProjectionMatrix()), sides ??= Frustum.GetPlanes(Matrix.Identity()));
      } else {
        sides = null;
        body.position.set(toLight.x * BODY_DISTANCE_M, toLight.y * BODY_DISTANCE_M, toLight.z * BODY_DISTANCE_M);
      }
      const sun = sunAt(fraction), moon = moonAt(fraction);
      glow.toSun = sun;
      if (place) {
        const height = sunHeightAt(fraction);
        if (!overworld && height.altDeg !== gradedAlt) setGrade(place, height);
        // The exposure opens by day for what the sun lights (mood/noon.ts); the sky and the air are lights themselves, so
        // they give it back, or the haze would burn to white. The air is mixed in gamma space, the dome drawn linear.
        const open = dayOpening(place, height.altDeg);
        const sky = skyColorAt(place, fraction).scaleInPlace(open ** (-1 / 2.2));
        scene.clearColor = new Color4(sky.r, sky.g, sky.b, 1);
        scene.fogColor = sky;
        scene.fogDensity = place.fogDensity;
        const lit = lightsAt(place, fraction);
        scene.ambientColor = lit.ambient;
        skyLight.diffuse = lit.skyLight.diffuse;
        skyLight.groundColor = lit.skyLight.ground;
        skyLight.intensity = lit.skyLight.intensity;
        body.diffuse = lit.body.diffuse;
        bodyIs.sun = lit.body.sun;
        body.specular = body.diffuse;
        body.intensity = lit.body.intensity;
        const f = lit.fill.direction;
        fillLight.direction.set(f.x, f.y, f.z);
        fillLight.diffuse = skyLight.diffuse;
        fillLight.intensity = lit.fill.intensity;
        place.sun.color.multiplyToRef(day.sunTint, glow.color).scaleInPlace(day.glow * HALO);
        heavens.frame(nowMs, {
          look: place, fraction, sun, moon, direct, open,
          colors: { horizon: sky, zenith: sky.multiply(day.zenith), toSun: glow.toSun, glow: glow.color, night: day.night },
          sunDisc: day.sunDiscAlpha, moonDisc: day.moonDiscAlpha,
        });
      }

      sunDisc.mesh.position.set(sun.x * DISC_DISTANCE_M, sun.y * DISC_DISTANCE_M, sun.z * DISC_DISTANCE_M);
      sunDisc.mesh.visibility = day.sunDiscAlpha;
      SUN_DISC.color.multiplyToRef(day.sunTint, sunDisc.m.emissiveColor);
      moonDisc.mesh.position.set(moon.x * DISC_DISTANCE_M, moon.y * DISC_DISTANCE_M, moon.z * DISC_DISTANCE_M);
      moonDisc.mesh.visibility = day.moonDiscAlpha;

      const seconds = nowMs / 1000;
      shadowed = nearestLights(lamps.map((l) => l.def.at), camera, SHADOW_MAP_LIGHTS, shadowed);
      const holding = lamps.map((l) => l.index), defs = lamps.map((l) => l.def);
      const lists = lamps.map((l) => [...l.shadows.getShadowMap()!.renderList!]);
      placeLamps(holding, SHADOW_MAP_LIGHTS, shadowed.map((k) => holding[k]!)).forEach((index, i) => {
        if (index === holding[i]) return;
        const lamp = lamps[i]!, from = holding.indexOf(index), def = defs[from]!;
        Object.assign(lamp, { def, index });
        lamp.light.position.set(def.at.x, def.at.y, def.at.z);
        lamp.light.diffuse.copyFrom(def.color);
        lamp.light.range = lamp.light.shadowMaxZ = def.rangeM;
        const list = lamp.shadows.getShadowMap()!.renderList!;
        list.length = 0;
        list.push(...lists[from]!);
      });
      shadowed = lamps.map((_, i) => i).filter((i) => i < SHADOW_MAP_LIGHTS);
      lamps.forEach(({ def, light, index: i }) => {
        const waver = 0.6 * Math.sin(seconds * FLICKER_RAD_PER_SEC[0] + i * 2.1)
          + 0.4 * Math.sin(seconds * FLICKER_RAD_PER_SEC[1] + i);
        light.intensity = def.intensity * fireLevel(def.dayShare, day.night, day.glow) * (1 + def.flicker * waver);
      });
      lighting.skyBrightness = skyLight.intensity * luminance(skyLight.diffuse);
      lighting.direct = { toLight, brightness: body.intensity * luminance(body.diffuse) };
      lighting.lamps = lamps.map(({ def, light }) => ({
        at: def.at, rangeM: def.rangeM, brightness: light.intensity * luminance(light.diffuse),
      }));
    },

    tintAt(at, out, low = false) {
      const by = low ? { ...LOW_LIGHT, direct: Math.max(0, direct.toLight.y) } : SPRITE_LIGHT;
      out.copyFrom(skyLight.diffuse).scaleInPlace(skyLight.intensity * by.sky);
      body.diffuse.scaleAndAddToRef(body.intensity * by.direct, out);
      for (const { def, light } of lamps) {
        const near = 1 - Math.hypot(at.x - def.at.x, at.y - def.at.y, at.z - def.at.z) / def.rangeM;
        if (near > 0) light.diffuse.scaleAndAddToRef(light.intensity * near * by.map, out);
      }
      return holdSpriteLight(out.scaleInPlace(heavens.shadeAt(at)), scene.imageProcessingConfiguration.exposure);
    },

    lightWay: (at, out) => lightWayAt(at, lighting, out),
    blobs: (material, lengthM, widthM) => createBlobs(scene, lighting, material, lengthM, widthM),
    cardYaw: () => cardYawRad(direct.toLight),
    glow,
    colorUniforms: heavens.colorUniforms,
  };
}
