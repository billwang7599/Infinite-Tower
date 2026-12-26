/** What a fight's systems share besides the ECS world: its physics, its arena, what happened and how it stands. */
import type { Entity, World } from "../../core/ecs.js";
import type { Vec3 } from "../../core/math.js";
import type { ItemId } from "../../items/items.js";
import type { Form, SkillElement } from "../../skills/skill.js";
import type { Damage } from "../../weapons/weapons.js";
import type { ArenaDef } from "../../world/arena.js";
import type { TeamId } from "../components.js";
import type { ArenaPhysics } from "./physics/arena-physics.js";

export type FightState = "fighting" | "won" | "lost";

export interface FightOutcome {
  state: FightState;
  /** Seconds in the current state (since the fight started, or since it was decided). */
  stateTime: number;
}

/**
 * Something that happened this step that the client shows (the screen shakes) but the fight doesn't need again. `at`:
 * where a projectile struck. `byType`: a physical hit's damage by type.
 */
export type FightEvent =
  | {
    type: "hit"; by: Entity; target: Entity; team: TeamId; damage: number; weapon: boolean; at?: Vec3; byType?: Damage;
    /** The one big blow on a broken guard. */
    blow?: boolean;
    /** The giant's part it struck (giant/parts.ts). */
    part?: string;
  }
  /** A giant's part broke. */
  | { type: "partBreak"; enemy: Entity; part: string }
  /** A charging enemy slammed into the wall, or a slam came down. */
  | { type: "slam"; enemy: Entity }
  | { type: "block"; by: Entity; target: Entity; broken?: boolean; perfect?: boolean; at?: Vec3 }
  | { type: "feint"; by: Entity }
  | { type: "parry"; by: Entity; target: Entity; clash: boolean; grind?: boolean }
  | { type: "guardBreak"; target: Entity }
  /** A cut met a monster's claw, bite or lunge (weapons/meet.ts): knocked aside, worn; `partial` off by a way. */
  | { type: "meet"; by: Entity; target: Entity; partial: boolean }
  /** A cut chained straight off another (mashing) that would have met: beaten aside, doing nothing (weapons/meet.ts). */
  | { type: "beatenAside"; by: Entity; target: Entity }
  | { type: "skill"; form: Form; elements: readonly SkillElement[]; at: Vec3; radiusM?: number }
  | { type: "pageWritten"; player: Entity; page: number }
  | { type: "used"; player: Entity; item: ItemId; brokeThrough: boolean };

export interface FightContext {
  world: World;
  physics: ArenaPhysics;
  arena: ArenaDef;
  /** In seat order, joiners included. */
  players: readonly Entity[];
  enemies: readonly Entity[];
  /** This step's; emptied as each step starts. */
  events: FightEvent[];
  outcome: FightOutcome;
}
