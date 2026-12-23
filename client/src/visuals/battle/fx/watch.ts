import type { EnemyState, PlayerAction } from "@infinite-tower/shared";
import type { Kick } from "./floors.js";

/**
 * What a fighter's state changing means for the effects, the logic only: a dodge or a rush setting off kicks up the
 * floor, coming down lands, a boar's charge keeps throwing clods, an enemy's poise breaking, an enemy dying.
 */
export interface Seen {
  action: PlayerAction | null;
  state: EnemyState | null;
  grounded: boolean | null;
  alive: boolean;
}

export type Moment = Kick | "poiseBreak" | "death";

const RUSHES: readonly EnemyState[] = ["lunge", "charge", "pounce", "sidestep"];
const LANDINGS: readonly EnemyState[] = ["pounceRecover", "chargeRecover", "lungeRecover"];

export function momentsOf(was: Seen | null, now: Seen): Moment[] {
  const out: Moment[] = [];
  if (!was) return out;
  if (was.alive && !now.alive) return ["death"];
  if (!now.alive) return out;
  if (now.action === "dodge" && was.action !== "dodge") out.push("kick");
  if (now.grounded === true && was.grounded === false) out.push("land");
  if (now.state !== was.state && now.state !== null) {
    if (RUSHES.includes(now.state)) out.push("kick");
    else if (LANDINGS.includes(now.state) && was.state !== null && RUSHES.includes(was.state)) out.push("land");
    if (now.state === "staggered") out.push("poiseBreak");
  }
  return out;
}

/** Whether it's mid-charge, throwing clods as it runs. */
export const charging = (now: Seen): boolean => now.alive && now.state === "charge";
