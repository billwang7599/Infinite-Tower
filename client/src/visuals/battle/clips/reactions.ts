import { Body, Enemy, PLAYER, type Entity, type World } from "@infinite-tower/shared";
import { BOUNCE_MS, PARRY_BOUNCE_MS } from "../impact.js";
import { heldAt, type HeldSample } from "./heldClip.js";
import { motionClips } from "./clip.js";

/**
 * A fighter's reaction to what its guard or blade met, drawn by its own clip over the time the fight already gives
 * it: "pushed" a blocked hit driving the guard back (as long as the push slides, no shorter than the block's bounce),
 * "perfect" a perfect block and "parry" a swing parry, for whoever made it (as long as the parried one's bounce).
 * Drawing only: what it shows has already happened in the fight.
 */
export type ReactionKind = "pushed" | "perfect" | "parry";
export interface Reaction { kind: ReactionKind; ageTime: number; durationTime: number }

const stores = new WeakMap<object, Map<Entity, Reaction>>();
const storeOf = (scene: object): Map<Entity, Reaction> => {
  let s = stores.get(scene);
  if (!s) stores.set(scene, s = new Map());
  return s;
};

export const PERFECT_TIME = PARRY_BOUNCE_MS / 1000;
export const PARRY_TIME = PARRY_BOUNCE_MS / 1000;
export const LEAST_PUSH_TIME = BOUNCE_MS / 1000;

/** How long a blocked hit's push slides: its speed lost at the fighter's own deceleration. */
export function pushTime(world: World, e: Entity): number {
  const body = world.get(e, Body);
  const speed = body ? Math.hypot(body.vel.x, body.vel.z) : 0, accel = world.get(e, Enemy)?.move.accel ?? PLAYER.accel;
  return Math.max(LEAST_PUSH_TIME, accel > 0 ? speed / accel : 0);
}

/** Starts `kind` on `e` (in `scene`, the arena's), over `durationTime`; with clips off (`?motion=code`), nothing. */
export function react(scene: object, e: Entity, kind: ReactionKind, durationTime: number): void {
  if (motionClips()) storeOf(scene).set(e, { kind, ageTime: 0, durationTime });
}

/**
 * Its reaction's moment, `dt` (s) on from the last; it's forgotten once over. Each fighter's drawing asks once a
 * frame, so it's aged by its own frames.
 */
export function reactionAt(scene: object, e: Entity, dt: number): HeldSample | null {
  const store = storeOf(scene), r = store.get(e);
  if (!r) return null;
  r.ageTime += dt;
  if (r.ageTime >= r.durationTime) {
    store.delete(e);
    return null;
  }
  return heldAt(r.kind, { share: r.ageTime / r.durationTime });
}
