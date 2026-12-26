/** The colour of the bits a hit knocks off each body (what it's made of: fight/bodies.ts). */
import { Enemy, type EnemyId, type Entity, type World } from "@infinite-tower/shared";
import type { Rgb } from "./recipes.js";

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
  "quarry-warden": [0.58, 0.5, 0.4],
  "old-tusker": [0.5, 0.45, 0.38],
  "cairn-wolf": [0.32, 0.31, 0.31],
  "pale-lurker": [0.66, 0.65, 0.64],
};

export const bitsOf = (world: World, e: Entity): Rgb | null => {
  const enemy = world.get(e, Enemy);
  return enemy ? BODY_BITS[enemy.def.id] : null;
};
