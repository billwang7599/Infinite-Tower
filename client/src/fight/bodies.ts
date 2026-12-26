/**
 * What each fighter's body is made of, and how a blow landed, for what a contact looks and sounds like (audio/contact.ts,
 * visuals/battle/fx): fur puffs tufts and thuds, scales clack and chip, metal rings and sparks, wood knocks and
 * splinters, slime splashes, stone knocks deep and chips. Players are cloth over flesh.
 */
import {
  ActiveHit, Enemy, Health, Wielder, type EnemyId, type Entity, type World,
} from "@infinite-tower/shared";

export type Material = "flesh" | "fur" | "scales" | "metal" | "wood" | "slime" | "stone";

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
  "quarry-warden": "stone",
  "old-tusker": "fur",
  "cairn-wolf": "fur",
  "pale-lurker": "slime",
};

export const materialOf = (world: World, e: Entity): Material => {
  const enemy = world.get(e, Enemy);
  return enemy ? BODY_MATERIAL[enemy.def.id] : "flesh";
};

/** The blow that landed was a danger move (a charged heavy, a gore, a surge): only a dodge would have stopped it. */
export const dangerBlow = (world: World, by: Entity): boolean =>
  !!world.get(by, ActiveHit)?.danger || !!world.get(by, Wielder)?.swing?.danger;

/** The blow that landed was the last. */
export const killed = (world: World, target: Entity): boolean => (world.get(target, Health)?.hp ?? 1) <= 0;
