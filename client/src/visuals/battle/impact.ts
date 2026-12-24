import {
  Body, FIXED_DT, Health, smoothstep, weaponItemIn, Wielder, type Entity, type SwingData, type Vec3, type World,
} from "@infinite-tower/shared";
import { LocalPlayer } from "../../modes/components.js";
import { dangerBlow } from "../../fight/bodies.js";
import { CONTACT_LOOKS, hitKind, punchOf, type ContactKind } from "./fx/recipes.js";
import { fxNow } from "./fx/tier.js";
import { mauled, spray } from "./maul.js";
import type { ArenaScene } from "./scene.js";
import { wayCut, type Cut } from "./weapons.js";

export const HIT_STOP_MS = 50;
// Long enough that the held swing catches up without a snap (the catch-up frame was the fastest of the swing).
export const HIT_STOP_EASE_MS = 160;
const HIT_STOP_KICK_RAD = 0.006;
export const JOLT_M = 0.18;
export const JOLT_MS = 140;
// The push away from the attacker, as a share of the push along the swing.
const JOLT_AWAY_SHARE = 0.5;
const BOUNCE_M = 0.12;
export const BOUNCE_MS = 120;
export const SPARK_UP_M = 0.3;
const PARRY_BOUNCE_M = 0.3;
export const PARRY_BOUNCE_MS = 220;
const BROKEN_JOLT_M = 0.35;
const BROKEN_JOLT_MS = 200;
/** The big blow on a broken guard: its swing held this much longer, its target jolted this many times as far. */
const BLOW_HOLD_MS = 70;
const BLOW_JOLT_SHARE = 1.8;
/** A danger move landing: jolted this many times as far. */
export const DANGER_JOLT_SHARE = 1.5;

// A turn of the head, not a move of the eye: moved, the arms half a metre off would leap across the view.
export const SHAKE_RAD_PER_M = 0.14;
const SHAKE_WAVES = [
  { hz: 4.7, phase: 0, share: 0.7 }, { hz: 8.9, phase: 1.9, share: 0.3 },
] as const;

/** `time`: seconds, any running clock; `amount`: the scene's shake. Two waves each way, so it never quite repeats. */
export function shakeTurn(time: number, amount: number): { pitchRad: number; yawRad: number } {
  amount *= fxNow().shakeShare;
  if (amount <= 0) return { pitchRad: 0, yawRad: 0 };
  const wave = (offset: number) => SHAKE_WAVES.reduce((sum, w) =>
    sum + w.share * Math.sin(2 * Math.PI * w.hz * time + w.phase + offset), 0);
  const most = amount * SHAKE_RAD_PER_M;
  return { pitchRad: most * wave(0), yawRad: most * wave(2.4) };
}

export interface Impact { ageMs: number; push: Vec3; pushMs: number }

export function impactPose({ ageMs, push, pushMs }: Impact): { offset: Vec3; done: boolean } {
  if (ageMs >= pushMs) return { offset: { x: 0, y: 0, z: 0 }, done: true };
  const k = Math.sin((Math.PI * ageMs) / pushMs);
  return { offset: { x: push.x * k, y: push.y * k, z: push.z * k }, done: false };
}

/** `step`: how far along it's drawn, in fight steps. */
export interface Swung { swing: SwingData; step: number }
/**
 * `held`: the swing drawn at contact, taken on the drawing's next frame (null: none). `kickRad`: how hard the camera
 * punches, by the contact's weight (fx/recipes.ts; the plain kick when unset).
 */
export interface HitStop { ageMs: number; held?: Swung | null; kickRad?: number; stopMs?: number; easeMs?: number }

/** How long a stop holds before it eases out: by the contact's weight (fx/recipes.ts), the plain hit's when unset. */
const stopMsOf = (stop: HitStop): number => stop.stopMs ?? HIT_STOP_MS;
const easeMsOf = (stop: HitStop): number => stop.easeMs ?? HIT_STOP_EASE_MS;
const holdShare = (stop: HitStop): number =>
  1 - smoothstep(stopMsOf(stop), stopMsOf(stop) + easeMsOf(stop), stop.ageMs);
export const hitStopDone = (stop: HitStop): boolean => stop.ageMs >= stopMsOf(stop) + easeMsOf(stop);
/**
 * The ease never outlasts the held swing: one struck late in its arc catches up by its last step, so it hands over to the
 * guard from where the fight has it, not from a pose behind it.
 */
const easeMsFor = (stop: HitStop, held: Swung): number => {
  const leftMs = (held.swing.endAt - 2 - held.step) * FIXED_DT * 1000 - stopMsOf(stop);
  return Number.isFinite(leftMs) ? Math.min(HIT_STOP_EASE_MS, Math.max(1, leftMs)) : HIT_STOP_EASE_MS;
};
export const swingHeld = (stop: HitStop | undefined): boolean => !!stop?.held && stop.ageMs < stopMsOf(stop);
export const hitStopKickRad = (stop: HitStop | undefined): number =>
  stop ? (stop.kickRad ?? HIT_STOP_KICK_RAD) * holdShare(stop) : 0;

/** `last`: the swing drawn last frame, which a block or a parry may have ended. */
export function heldSwing(stop: HitStop | undefined, live: Swung | null, last: Swung | null): Swung | null {
  if (!stop) return live;
  if (stop.held === undefined) {
    stop.held = live && last?.swing !== live.swing ? live : last;
    if (stop.held) stop.easeMs = easeMsFor(stop, stop.held);
  }
  const { held } = stop;
  if (!held || (live && live.swing !== held.swing)) return live;
  const k = holdShare(stop);
  if (!live) return k >= 1 ? held : null;
  return { swing: live.swing, step: live.step + (held.step - live.step) * k };
}

/** `away` and `right` (the camera's) are unit and level. */
export function joltOf(cut: Cut | null, away: Vec3, right: Vec3): Vec3 {
  const way = cut ?? { x: 0, y: 0 };
  const x = away.x * JOLT_AWAY_SHARE + right.x * way.x, z = away.z * JOLT_AWAY_SHARE + right.z * way.x, y = way.y;
  const k = JOLT_M / Math.hypot(x, y, z);
  return { x: x * k, y: y * k, z: z * k };
}

export const levelUnit = (from: Vec3, to: Vec3): Vec3 => {
  const x = to.x - from.x, z = to.z - from.z, l = Math.hypot(x, z);
  return l > 1e-6 ? { x: x / l, y: 0, z: z / l } : { x: 0, y: 0, z: 1 };
};

/**
 * `shot`: where a projectile struck: only the target is jolted, away from it. `blow`: the one big blow on a broken
 * guard: held longer, jolted further, with the break's shards.
 */
export function strike(scene: ArenaScene, world: World, by: Entity, target: Entity, shot?: Vec3, blow = false): void {
  const hands = world.get(by, Wielder)?.hands;
  if (!hands || !weaponItemIn(hands)) return mauled(scene, world, by, target);
  const { eye, at } = scene.battle.view;
  const ahead = levelUnit(eye, at), right = { x: ahead.z, y: 0, z: -ahead.x };
  const away = levelUnit(shot ?? world.require(by, Body).pos, world.require(target, Body).pos);
  const swing = world.get(by, Wielder)?.swing, cut = swing ? wayCut(swing.way, !world.has(by, LocalPlayer)) : null;
  const push = joltOf(cut, away, right);
  const killed = (world.get(target, Health)?.hp ?? 1) <= 0;
  const danger = dangerBlow(world, by);
  const kind: ContactKind = shot ? "stabHit" : danger ? "dangerHit" : hitKind(swing?.attack ?? null, swing?.way ?? null);
  if (!shot) hold(scene, by, killed ? "kill" : kind, blow ? BLOW_HOLD_MS : 0);
  const k = blow ? BLOW_JOLT_SHARE : danger ? DANGER_JOLT_SHARE : 1;
  scene.impacts.set(target, { ageMs: 0, push: { x: push.x * k, y: push.y * k, z: push.z * k }, pushMs: JOLT_MS * k });
  if (blow) guardBroken(scene, world, null, target);
  const t = world.require(target, Body).pos;
  if (world.has(target, LocalPlayer)) {
    markHurt(scene, eye, at, t, cut, kind === "hit" || kind === "stabHit" ? "hit" : "heavyHit");
    return;
  }
  const struck = shot ?? { x: t.x - away.x * 0.3, y: t.y + SPARK_UP_M * 0.6, z: t.z - away.z * 0.3 };
  const way = cut ? unit({ x: right.x * cut.x, y: cut.y, z: right.z * cut.x }) : away;
  scene.skills.fx.contact(kind, struck, way);
  spray(scene, world, target, struck, way, kind !== "hit" && kind !== "stabHit");
}

/** Closer than this, the eye is in your own head (backed to the wall, aiming). */
const OWN_HEAD_M = 0.45;
/** Seen from behind, a hit on you is the hit's own look this big on your near shoulder; from in your head, the small cut. */
const HURT_BEHIND_SCALE = 0.75;

export function markHurt(scene: ArenaScene, eye: Vec3, at: Vec3, you: Vec3, cut: Cut | null, behind: ContactKind): void {
  const mark = hurtMark(eye, at, you, cut), own = Math.hypot(eye.x - you.x, eye.z - you.z) < OWN_HEAD_M;
  if (own) scene.skills.fx.contact("hurt", mark.at, mark.way);
  else scene.skills.fx.contact(behind, mark.at, mark.way, HURT_BEHIND_SCALE);
}
/** The eye in your head: the cut is marked this far ahead of it (m), off to the side the blade came from and a little up. */
const HURT_AHEAD_M = 0.9;
const HURT_SIDE_M = 0.34;
const HURT_UP_M = 0.08;

/**
 * Where a hit on you is marked, and its slant. With the eye in your head, off to one side of the view, a little above its
 * middle: never on the floor, never over the locked foe at the centre. Seen from behind, on your own near shoulder.
 * The cut always lies slanted, so a vertical swing never draws a column over the foe.
 */
export function hurtMark(eye: Vec3, at: Vec3, you: Vec3, cut: Cut | null): { at: Vec3; way: Vec3 } {
  const ahead = levelUnit(eye, at), right = { x: ahead.z, y: 0, z: -ahead.x };
  const side = cut && Math.abs(cut.x) > 0.2 ? -Math.sign(cut.x) : 1;
  const way = unit({ x: right.x * side * 0.8, y: -0.6, z: right.z * side * 0.8 });
  if (Math.hypot(eye.x - you.x, eye.z - you.z) < OWN_HEAD_M) {
    return {
      at: {
        x: eye.x + ahead.x * HURT_AHEAD_M + right.x * side * HURT_SIDE_M,
        y: eye.y + HURT_UP_M,
        z: eye.z + ahead.z * HURT_AHEAD_M + right.z * side * HURT_SIDE_M,
      },
      way,
    };
  }
  const toEye = levelUnit(you, eye);
  return {
    at: { x: you.x + toEye.x * 0.25 - right.x * 0.12, y: you.y + SPARK_UP_M * 0.8, z: you.z + toEye.z * 0.25 - right.z * 0.12 },
    way,
  };
}

/**
 * Holds a fighter's swing (hit-stop); the camera's punch, if it's yours, by the contact's weight. `extraMs`: held that
 * much longer than a plain hit (drawing only: the fight runs on).
 */
export const hold = (scene: ArenaScene, e: Entity, kind?: ContactKind, extraMs = 0) => {
  const fx = fxNow();
  scene.hitStops.set(e, {
    ageMs: -extraMs, ...kind && { stopMs: CONTACT_LOOKS[kind].holdMs },
    ...(fx.contact && kind ? { kickRad: punchOf(kind, fx.shakeShare) } : {}),
  });
};

const unit = (v: Vec3): Vec3 => {
  const l = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / l, y: v.y / l, z: v.z / l };
};

export function arrowStopped(
  scene: ArenaScene, world: World, guard: Entity, struck: Vec3, how: { perfect?: boolean; broken?: boolean },
): void {
  const { perfect, broken } = how;
  const g = world.require(guard, Body).pos, back = levelUnit(struck, g);
  const push = { x: back.x * BOUNCE_M, y: 0, z: back.z * BOUNCE_M };
  scene.impacts.set(guard, { ageMs: 0, push, pushMs: BOUNCE_MS });
  const brokenAt = { x: g.x, y: g.y + SPARK_UP_M, z: g.z };
  if (fxNow().contact) {
    scene.skills.fx.contact(perfect ? "perfect" : "block", struck, { x: -back.x, y: 0.4, z: -back.z });
    if (broken) scene.skills.fx.contact("guardBreak", brokenAt, null);
    return;
  }
  if (perfect) scene.skills.bursts.parry(struck);
  else scene.skills.bursts.sparks(struck);
  if (broken) scene.skills.bursts.guardBroken(brokenAt);
}

export const meeting = (a: Vec3, b: Vec3): Vec3 =>
  ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 + SPARK_UP_M, z: (a.z + b.z) / 2 });

/** `kind`: a swing stopped on a guard ("block": a dull thud) or two blades meeting ("clash": white sparks). */
export function clash(
  scene: ArenaScene, world: World, stopped: Entity, guard: Entity, kind: "block" | "clash" = "block",
): void {
  const hands = world.get(stopped, Wielder)?.hands;
  if (!hands || !weaponItemIn(hands)) return;
  const a = world.require(stopped, Body).pos, b = world.require(guard, Body).pos, back = levelUnit(b, a);
  const push = { x: back.x * BOUNCE_M, y: 0, z: back.z * BOUNCE_M };
  hold(scene, stopped, kind);
  scene.impacts.set(stopped, { ageMs: 0, push, pushMs: BOUNCE_MS });
  if (fxNow().contact) scene.skills.fx.contact(kind, meeting(a, b), { x: back.x, y: 0.5, z: back.z });
  else scene.skills.bursts.sparks(meeting(a, b));
}

/** `kind`: a perfect block (gold) or a swing parry (cold blue-white): told apart at a glance. */
export function parried(
  scene: ArenaScene, world: World, blocker: Entity, attacker: Entity, kind: "perfect" | "parry" = "perfect", heat = 0,
): void {
  const a = world.require(attacker, Body).pos, p = world.require(blocker, Body).pos, back = levelUnit(p, a);
  const push = { x: back.x * PARRY_BOUNCE_M, y: 0, z: back.z * PARRY_BOUNCE_M };
  hold(scene, blocker, kind, heat * RALLY_HOLD_MS);
  hold(scene, attacker, kind, heat * RALLY_HOLD_MS);
  scene.impacts.set(attacker, { ageMs: 0, push, pushMs: PARRY_BOUNCE_MS });
  const at = meeting(a, p);
  if (!fxNow().contact) return scene.skills.bursts.parry(at);
  scene.skills.fx.contact(kind, at, null, 1 + RALLY_GROWTH * heat);
  // A rally running hot: white sparks thrown wide under the rings.
  if (heat >= 2) scene.skills.fx.contact("clash", at, { x: 0, y: 1, z: 0 }, 0.6 + 0.15 * heat);
}

/** Each step of a rally's heat (audio/contact.ts's nextRally): the parry held this much longer, drawn this much bigger. */
const RALLY_HOLD_MS = 8;
const RALLY_GROWTH = 0.14;

/** `by`: who broke it, the jolt away from them; null: the guard gave to wear (a rally's), no jolt of its own. */
export function guardBroken(scene: ArenaScene, world: World, by: Entity | null, target: Entity): void {
  const t = world.require(target, Body).pos;
  if (by !== null) {
    const away = levelUnit(world.require(by, Body).pos, t);
    const push = { x: away.x * BROKEN_JOLT_M, y: 0, z: away.z * BROKEN_JOLT_M };
    scene.impacts.set(target, { ageMs: 0, push, pushMs: BROKEN_JOLT_MS });
  }
  const at = { x: t.x, y: t.y + SPARK_UP_M, z: t.z };
  if (fxNow().contact) scene.skills.fx.contact("guardBreak", at, null);
  else scene.skills.bursts.guardBroken(at);
}
