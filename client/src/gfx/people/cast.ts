/** Everyone drawn in the new style so far; anyone not here keeps their old sprite. */
import type { EnemyId, NpcId } from "@infinite-tower/shared";
import { koboldSwordsman } from "./kobold.js";
import { aldric, bram, hollis, wanderer, type Person } from "./people.js";
import type { Gait } from "./pose.js";

export interface Cast { person: Person; gaits: readonly Gait[] }

/** NPCs only ever stand, so only that is drawn for them. */
const STANDS = ["stand"] as const, WALKS = ["stand", "walk", "run"] as const;

export const CAST = {
  player: { person: wanderer, gaits: WALKS },
  hollis: { person: hollis, gaits: STANDS },
  herald: { person: aldric, gaits: STANDS },
  bram: { person: bram, gaits: STANDS },
  "kobold-swordsman": { person: koboldSwordsman, gaits: WALKS },
} as const satisfies Partial<Record<NpcId | EnemyId | "player", Cast>>;

export type CastId = keyof typeof CAST;

export const inCast = (id: string): id is CastId => Object.hasOwn(CAST, id);
