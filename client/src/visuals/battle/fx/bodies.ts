/**
 * What each fighter's body is made of, for what a hit on it looks and sounds like: fur puffs tufts and thuds, scales
 * clack and chip, metal rings and sparks, wood knocks and splinters, slime splashes. Players are cloth over flesh.
 */
import {
  ActiveHit, Enemy, Health, Wielder, type EnemyId, type Entity, type World,
} from "@infinite-tower/shared";
import type { Rgb } from "./recipes.js";

export type Material = "flesh" | "fur" | "scales" | "metal" | "wood" | "slime";

export const BODY_MATERIAL: Record<EnemyId, Material> = {
  "wild-boar": "fur",
  "grey-wolf": "fur",
  chicken: "fur",
  "kobold-swordsman": "scales",
  "kobold-greatsword": "scales",
  "kobold-shieldbearer": "metal",
  "goblin-warlock": "flesh",
  "training-dummy": "wood",
  bram: "flesh",
  "bog-lurker": "slime",
};

/** The colour of the bits a hit knocks loose: the body's own, never a marker. */
export const BODY_BITS: Record<EnemyId, Rgb> = {
  "wild-boar": [0.42, 0.28, 0.18],
  "grey-wolf": [0.6, 0.6, 0.62],
  chicken: [0.95, 0.93, 0.88],
  "kobold-swordsman": [0.55, 0.5, 0.32],
  "kobold-greatsword": [0.55, 0.5, 0.32],
  "kobold-shieldbearer": [0.7, 0.7, 0.72],
  "goblin-warlock": [0.4, 0.55, 0.3],
  "training-dummy": [0.72, 0.55, 0.32],
  bram: [0.5, 0.4, 0.3],
  "bog-lurker": [0.32, 0.52, 0.24],
};

export const materialOf = (world: World, e: Entity): Material => {
  const enemy = world.get(e, Enemy);
  return enemy ? BODY_MATERIAL[enemy.def.id] : "flesh";
};

export const bitsOf = (world: World, e: Entity): Rgb | null => {
  const enemy = world.get(e, Enemy);
  return enemy ? BODY_BITS[enemy.def.id] : null;
};

/** The blow that landed was a danger move (a charged heavy, a gore, a surge): only a dodge would have stopped it. */
export const dangerBlow = (world: World, by: Entity): boolean =>
  !!world.get(by, ActiveHit)?.danger || !!world.get(by, Wielder)?.swing?.danger;

/** The blow that landed was the last. */
export const killed = (world: World, target: Entity): boolean => (world.get(target, Health)?.hp ?? 1) <= 0;
