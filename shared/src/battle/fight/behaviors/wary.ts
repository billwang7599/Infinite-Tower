/**
 * A beast reading a string of swings (a masher), as the Kobold Swordsman does (read.ts) but simpler: it sees only its
 * target's swings starting, never their keys. Swings in a row, each begun within `gapTime` of the last one's end while
 * it's near, make a string; from the `after`th, each further swing may make it wary, by `chance`. A pause (counted only
 * while near) ends the string, and a longer one (`calmTime`) its wariness; a defence (a block, a dodge) ends both at
 * once, so a player who hits once or twice and then guards or steps back is never read. What a wary beast
 * does is its own attack's (the boar bristles, lunge.ts), and it acts on it only `reactTime` after turning wary.
 */
import type { World } from "../../../core/ecs.js";
import type { WaryDef } from "../../defs.js";
import { Player, Wielder, type EnemyData, type WaryState } from "../../components.js";
import { roll } from "./common.js";

export const unwary = (): WaryState => ({ seen: 0, sinceSeen: 0, quiet: 0, wary: -1 });

/** Counts its target's string; call once a step before the attack's own logic. `nearM`: what counts as near. */
export function watchString(
  world: World, enemy: EnemyData, state: WaryState, def: WaryDef, nearM: number, dt: number,
): void {
  const target = enemy.sense.target, swing = target === null ? null : world.get(target, Wielder)?.swing ?? null;
  if (state.wary >= 0) state.wary += dt;
  // A defence (a block, a dodge) ends the string: that's a player reading it, not mashing.
  const action = target === null ? null : world.get(target, Player)?.action;
  if (action === "block" || action === "dodge") {
    Object.assign(state, unwary());
    return;
  }
  state.sinceSeen = swing ? 0 : state.sinceSeen + (enemy.sense.dist < nearM ? dt : 0);
  state.quiet = swing ? 0 : state.quiet + dt;
  if (state.seen > 0 && state.sinceSeen > def.gapTime) state.seen = 0;
  // Once wary it stays so a while after the string's end (a masher out of breath is still a masher); a defence, above,
  // calms it at once.
  if (state.wary >= 0 && state.quiet > def.calmTime) Object.assign(state, unwary());
  // A swing the controller started this step.
  if (!swing || swing.step !== 0 || swing.danger) return;
  state.seen++;
  if (state.wary < 0 && state.seen >= def.after && roll(enemy) < def.chance) state.wary = 0;
}

/** Wary long enough to act on it. */
export const actsOnIt = (state: WaryState, def: WaryDef): boolean => state.wary >= def.reactTime;
