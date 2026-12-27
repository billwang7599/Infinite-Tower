/**
 * The overworld's ambient life: campfire flames, embers, smoke and light pools; lamp, window and forge glow by night;
 * chimney smoke; each place's air life; the summoning pad's shimmer; dust kicked up by feet. Scaled by the graphics
 * tier (tiers.ts): low makes none of it.
 */
import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { dampFactor, type Vec2, type Vec3, type WorldLayout } from "@infinite-tower/shared";
import { quality } from "../../quality.js";
import { dayFractionAt, daylightAt } from "../../sky/daylight.js";
import { skyBlendAt } from "../chunks.js";
import { SPRITE_TILT_RAD } from "../cards.js";
import type { OverworldScene } from "../scene.js";
import { windTime } from "../wind.js";
import { airAt, AIR_KINDS, blendAir, type AirMix } from "./air.js";
import { firePool, lampOn, townGlow } from "./daylight.js";
import { emitterCache, nearestInto, type Emitters } from "./emitters.js";
import { Flames } from "./flame.js";
import { Feet } from "./feet.js";
import { Motes, type MoteFrame } from "./motes.js";
import { AIR, EMBERS, FIRE_POOL, FIRE_WARMTH, FORGE_EMBERS, FORGE_HALO, LAMP_HALO, LAMP_POOL, LAMP_WARMTH, PAD_FLOURISH, PAD_MOTES, SMOKE } from "./styles.js";
import { budgetOf, isOff, type AmbientBudget } from "./tiers.js";

/** Seconds between the slow updates (the hour's light, which emitters are nearest, the place's air). */
const REFRESH_TIME = 0.4;
/** Emitters further than this from the focus are given nothing. */
const EMITTER_REACH_TILES = 34;
const AIR_RATE = 0.8;
const FLOURISH = { padTiles: 1.6, jumpTiles: 3, motes: 36 };
const PAD_MOTES_EACH = 14;
const CHIMNEY_SHARE = 0.6;
const FORWARD = new Vector3(0, 0, 1);

export interface Ambient {
  frame(dt: number, focus: Vec3, player: Vec2 | null): void;
  dispose(): void;
}

interface Parts {
  budget: AmbientBudget;
  flames: Flames; firePools: Motes; fireWarmth: Motes; embers: Motes; smoke: Motes;
  lampHalos: Motes; lampPools: Motes; lampWarmth: Motes; forgeHalos: Motes; forgeEmbers: Motes; chimneys: Motes;
  pad: Motes | null; flourish: Motes | null;
  air: Map<keyof AirMix, Motes>;
  feet: Feet | null;
}

export function createAmbient(view: OverworldScene): Ambient {
  const { scene, camera } = view;
  const f: MoteFrame = { time: 0, right: new Vector3(), up: new Vector3(), camPos: camera.position, focus: new Vector3() };
  const forward = new Vector3(), flameUp = new Vector3(), tint = new Color3();
  let parts: Parts | null = null, map: WorldLayout | null = null, emitters: Emitters | null = null;
  let smokeFrom: Vec3[] = [], lampFloor: Vec3[] = [];
  let devOff = false, refresh = 0, night = 0, glow = 0, light = 1, town: StandardMaterial | null = null;
  const order: number[] = [], airNow = blendAir(airAt("kingdom", 0), airAt("kingdom", 0), 0), airWant = { ...airNow };
  const lastPlayer = { x: 0, z: 0 };
  let seen = false;
  const cache = emitterCache();

  const make = (): Parts | null => {
    const budget = budgetOf(quality.tier());
    if (isOff(budget) || devOff) return null;
    const n = budget.nearestEmitters;
    const air = new Map<keyof AirMix, Motes>();
    if (budget.airMotes > 0) {
      AIR_KINDS.forEach((k, i) => {
        if (AIR[k].share <= 0) return;
        const m = new Motes(scene, `air-${k}`, AIR[k].style, Math.ceil(budget.airMotes * AIR[k].share), 31 + i);
        m.setCount(m.capacity);
        air.set(k, m);
      });
    }
    const p: Parts = {
      budget,
      flames: new Flames(scene, n),
      firePools: new Motes(scene, "fire-pools", FIRE_POOL, n),
      fireWarmth: new Motes(scene, "fire-warmth", FIRE_WARMTH, n, 11),
      embers: new Motes(scene, "embers", EMBERS, n * budget.embersPerFire, 2),
      smoke: new Motes(scene, "smoke", SMOKE, n * budget.smokePerFire, 3),
      lampHalos: new Motes(scene, "lamp-halos", LAMP_HALO, n, 4),
      lampPools: new Motes(scene, "lamp-pools", LAMP_POOL, n, 5),
      lampWarmth: new Motes(scene, "lamp-warmth", LAMP_WARMTH, n, 12),
      forgeHalos: new Motes(scene, "forge-halos", FORGE_HALO, 6, 6),
      forgeEmbers: new Motes(scene, "forge-embers", FORGE_EMBERS, 6 * budget.embersPerFire, 7),
      chimneys: new Motes(scene, "chimneys", SMOKE, n * Math.ceil(budget.smokePerFire * CHIMNEY_SHARE), 8),
      pad: budget.pad ? new Motes(scene, "pad", PAD_MOTES, 2 * PAD_MOTES_EACH, 9) : null,
      flourish: budget.pad ? new Motes(scene, "pad-flourish", PAD_FLOURISH, FLOURISH.motes, 10) : null,
      air,
      feet: budget.footMotes > 0 ? new Feet(scene, budget.footMotes) : null,
    };
    // Compiled now, at load, so the first fire seen doesn't hitch.
    for (const m of all(p)) m.material.forceCompilation(m.mesh);
    refresh = 0;
    return p;
  };
  const all = (p: Parts) => [
    p.flames, p.firePools, p.fireWarmth, p.embers, p.smoke, p.lampHalos, p.lampPools, p.lampWarmth, p.forgeHalos, p.forgeEmbers, p.chimneys,
    ...(p.pad ? [p.pad] : []), ...(p.flourish ? [p.flourish] : []), ...p.air.values(), ...(p.feet ? p.feet.all : []),
  ];
  const drop = () => {
    if (parts) for (const m of all(parts)) m.dispose();
    parts = null;
    if (town?.emissiveTexture) town.emissiveTexture.level = 1;
  };
  const unsubscribe = quality.onChange(() => { drop(); parts = make(); });
  // Dev: `window.ambient(false)` turns it all off and back on, to time a frame with and without it.
  if (typeof window !== "undefined" && typeof location !== "undefined" && location.search.includes("debug")) {
    // `window.ambientScene` is the overworld's scene, for looking at single meshes and materials.
    (window as unknown as { ambientScene: unknown }).ambientScene = scene;
    (window as unknown as { ambient: (on: boolean) => void }).ambient = (on) => {
      devOff = !on;
      drop();
      parts = make();
      refresh = 0;
    };
  }
  parts = make();

  const near = (spots: Vec3[], count: number) => {
    nearestInto(spots, f.focus, count, EMITTER_REACH_TILES, order);
    return order;
  };
  const slow = (p: Parts) => {
    const day = daylightAt(dayFractionAt(Date.now()));
    night = day.night;
    glow = day.glow;
    view.sky.tintAt(f.focus, tint);
    light = Math.min(1, 0.12 + 0.9 * Math.max(tint.r, tint.g, tint.b));
    const e = emitters!, n = p.budget.nearestEmitters;
    const fires = near(e.campfires, n);
    p.flames.place(e.campfires, fires);
    p.firePools.place(e.campfires, fires, 1);
    p.fireWarmth.place(e.campfires, fires, 1);
    p.embers.place(e.campfires, fires, p.budget.embersPerFire);
    p.smoke.place(smokeFrom, fires, p.budget.smokePerFire);
    const lamps = near(e.lamps, n);
    p.lampHalos.place(e.lamps, lamps, 1);
    p.lampPools.place(lampFloor, lamps, 1);
    p.lampWarmth.place(lampFloor, lamps, 1);
    const forges = near(e.forges, 6);
    p.forgeHalos.place(e.forges, forges, 1);
    p.forgeEmbers.place(e.forges, forges, p.budget.embersPerFire);
    p.chimneys.place(e.chimneys, near(e.chimneys, n), Math.ceil(p.budget.smokePerFire * CHIMNEY_SHARE));
    p.pad?.place(e.pads, near(e.pads, 2), PAD_MOTES_EACH);
    for (const m of [p.smoke, p.chimneys]) m.shade(light);
    for (const [k, m] of p.air) if (!AIR[k].style.add) m.shade(light);
    const { near: a, next: b, nextShare } = skyBlendAt(map!, f.focus.x, f.focus.z);
    blendAir(airAt(a.theme, night), airAt(b.theme, night), nextShare, airWant);
    town ??= scene.getMaterialByName("town") as StandardMaterial | null;
    if (town?.emissiveTexture) town.emissiveTexture.level = townGlow(night, glow);
  };

  const wake = (p: Parts, player: Vec2 | null) => {
    if (!player || !p.flourish) return;
    const jumped = !seen || Math.hypot(player.x - lastPlayer.x, player.z - lastPlayer.z) > FLOURISH.jumpTiles;
    seen = true;
    lastPlayer.x = player.x;
    lastPlayer.z = player.z;
    if (!jumped) return;
    const pads = emitters!.pads;
    if (!nearestInto(pads, player, 1, FLOURISH.padTiles, order)) return;
    p.flourish.burst(pads[order[0]!]!, f.time, FLOURISH.motes);
  };

  return {
    frame(dt, focus, player) {
      const p = parts, now = view.state.map;
      if (!p || !now) return;
      const read = cache.get(now, view.state.held.revision);
      if (read !== emitters) {
        map = now;
        emitters = read;
        // From just above the flame's tip (flame.ts: foot 0.3 m, 1 m tall), never in front of it (emitters at 0.35 m).
        smokeFrom = emitters.campfires.map((c) => ({ x: c.x, y: c.y + 1.05, z: c.z }));
        lampFloor = emitters.lamps.map((l) => ({ x: l.x, y: 0.04, z: l.z }));
        refresh = 0;
        if (cache.isNewMap()) seen = false;
      }
      f.time = windTime(Date.now());
      f.focus.set(focus.x, focus.y, focus.z);
      camera.getDirectionToRef(Vector3.RightReadOnly, f.right);
      camera.getDirectionToRef(Vector3.UpReadOnly, f.up);
      camera.getDirectionToRef(FORWARD, forward);
      forward.y = 0;
      forward.normalize();
      // Leaning back with the sprites (scene.ts rotates their tops away from the camera), so it faces the high camera.
      flameUp.set(forward.x * Math.sin(SPRITE_TILT_RAD), Math.cos(SPRITE_TILT_RAD), forward.z * Math.sin(SPRITE_TILT_RAD));
      refresh -= dt;
      if (refresh <= 0) { refresh = REFRESH_TIME; slow(p); }
      wake(p, player);
      const k = dampFactor(AIR_RATE, dt);
      for (const kind of AIR_KINDS) airNow[kind] += (airWant[kind] - airNow[kind]) * k;
      const lamp = lampOn(night, glow);
      p.flames.frame(f, flameUp);
      p.firePools.frame(f, firePool(night, glow));
      p.fireWarmth.frame(f, firePool(night, glow));
      p.embers.frame(f, 1);
      p.smoke.frame(f, 0.11 * (1 - 0.45 * night));
      p.lampHalos.frame(f, 0.75 * lamp);
      p.lampPools.frame(f, lamp * (0.45 + 0.55 * night));
      p.lampWarmth.frame(f, lamp);
      p.forgeHalos.frame(f, 0.55 + 0.45 * lamp);
      p.forgeEmbers.frame(f, 1);
      p.chimneys.frame(f, 0.09 * (1 - 0.35 * night));
      p.pad?.frame(f, 0.55 + 0.35 * night);
      p.flourish?.frame(f, 1);
      for (const [kind, m] of p.air) m.frame(f, airNow[kind] * AIR[kind].alpha);
      p.feet?.frame(f, player, map, light);
    },
    dispose() {
      unsubscribe();
      drop();
    },
  };
}
