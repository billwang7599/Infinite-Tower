/**
 * A giant (most guardians): a foe whose body has parts worth going for, and big moves of its own. All data, so the
 * next giant is mostly a new def. Its rules are in fight/giant/; its state is the `Giant` component, saved and hashed
 * with the rest of the fight. Units: seconds, meters; local positions are x to its right, z ahead, from its center.
 */
import { defineComponent } from "../core/ecs.js";
import type { Vec2 } from "../core/math.js";
import type { EnemyData, EnemyState } from "./components.js";

/** When a part can be struck: always, only while the giant is down, or only in the opening after the move named. */
export type PartOpen = "always" | "down" | { after: string };

export interface GiantPartDef {
  id: string;
  x: number;
  z: number;
  radiusM: number;
  /** Its own pool: breaking it is what changes the fight. 0: it never breaks (a weak spot). */
  hp: number;
  /** Times the blow's damage, to the giant's HP as well as the part's. */
  damageFactor: number;
  open: PartOpen;
  /** Breaking it brings the giant down (once), and it limps after. */
  downs?: boolean;
}

/** A blow's ground shape: a circle centered ahead of it, or a ring around it (within `minDot` of its facing). */
export type GiantShape =
  | { kind: "circle"; aheadM: number; radiusM: number }
  | { kind: "ring"; innerM: number; outerM: number; minDot: number };

export interface GiantMoveDef {
  id: string;
  /** Starts when its target is this far from its center (fromM up to toM) and within `minDot` of its facing. */
  fromM: number;
  toM: number;
  minDot: number;
  windup: number;
  /** Stops turning toward its target this long before the blow: the dodge cue. */
  lockAt: number;
  live: number;
  recover: number;
  shape: GiantShape;
  damage: number;
  /** m/s: pushes a guard that blocks it. */
  knockback: number;
  /** A danger move (only a dodge or reach beats it); a miss leaves it open `missOpenTime` longer. */
  danger?: { missOpenTime: number };
  cooldown: number;
  firstDelay: number;
  /** Usable only while at least one of these parts is whole. */
  needs?: string[];
  /** Once its HP is under `belowHpShare`, it goes again straight after landing, with this shorter wind-up. */
  again?: { belowHpShare: number; windup: number };
  /** Shakes the ground when it lands. */
  slam?: boolean;
}

export interface GiantDef {
  parts: GiantPartDef[];
  /** A blow that strikes none of its parts. */
  bodyDamageFactor: number;
  /** A blow reaches a part whose edge is within this of the striker's center (or a projectile's point). */
  partReachM: number;
  /** Tried in order each step it's free. */
  moves: GiantMoveDef[];
  /** After any move's opening, this long before its next (its breath between moves: your turn to hit). */
  restTime: number;
  /** How long it stays down after a part that downs it breaks, rising included. */
  downTime: number;
  /** Its walk once a part that downs it is broken. */
  limpFactor: number;
  /** Under `belowHpShare` of its HP (its second phase) its cooldowns and rest are this share. */
  rage: { belowHpShare: number; cooldownFactor: number };
}

export interface GiantData {
  def: GiantDef;
  /** Each part's pool left, in `def.parts` order. */
  partHp: number[];
  broken: boolean[];
  /** The move under way or just done (its opening), as its index in `def.moves`; -1: none yet. */
  move: number;
  /** This blow is the move's second. */
  again: boolean;
  /** Seconds until each move may come again. */
  cooldowns: number[];
  /** Who this blow has met, as seat indices (players in the fight's order). */
  struck: number[];
}
export const Giant = defineComponent<GiantData>("Giant");

export const GIANT_STATES: readonly EnemyState[] = ["giantWindup", "giantStrike", "giantRecover", "giantDown"];

export function newGiant(def: GiantDef): GiantData {
  return {
    def, partHp: def.parts.map((p) => p.hp), broken: def.parts.map(() => false), move: -1, again: false,
    cooldowns: def.moves.map((m) => m.firstDelay), struck: [],
  };
}

/** A local point in the world, for a giant at `pos` facing `yaw`. */
export function partAt(pos: { x: number; z: number }, yaw: number, local: { x: number; z: number }): Vec2 {
  const fx = Math.sin(yaw), fz = Math.cos(yaw);
  // Its right is the facing turned a quarter clockwise seen from above.
  const rx = fz, rz = -fx;
  return { x: pos.x + rx * local.x + fx * local.z, z: pos.z + rz * local.x + fz * local.z };
}

/** Whether the part can be struck now. */
export function partOpen(giant: GiantData, enemy: Pick<EnemyData, "state">, part: GiantPartDef): boolean {
  const open = part.open;
  if (open === "always") return true;
  if (open === "down") return enemy.state === "giantDown";
  const move = giant.def.moves[giant.move];
  return enemy.state === "giantRecover" && move?.id === open.after;
}

/** The move under way, or the last one done. */
export const giantMove = (giant: GiantData): GiantMoveDef | null => giant.def.moves[giant.move] ?? null;
