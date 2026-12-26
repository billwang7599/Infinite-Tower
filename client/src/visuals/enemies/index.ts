import type { EnemyId, NpcId } from "@infinite-tower/shared";
import { personEnemyVisual } from "../battle/player.js";
import type { SpriteView } from "../../gfx/views.js";
import type { SpriteDraw } from "../sprites.js";
import type { Visual } from "../visuals.js";
import { lurkerVisual } from "./bog-lurker/animation.js";
import { lurkerSprite } from "./bog-lurker/sprite.js";
import { bramSprite } from "./bram/sprite.js";
import { chickenVisual } from "./chicken/animation.js";
import { chickenSprite } from "./chicken/sprite.js";
import { goblinVisual } from "./goblin-warlock/animation.js";
import { goblinSprite } from "./goblin-warlock/sprite.js";
import { wolfVisual } from "./grey-wolf/animation.js";
import { wolfSprite } from "./grey-wolf/sprite.js";
import { koboldGreatswordVisual } from "./kobold-greatsword/animation.js";
import { koboldGreatswordSprite } from "./kobold-greatsword/sprite.js";
import { koboldShieldbearerVisual } from "./kobold-shieldbearer/animation.js";
import { koboldShieldbearerSprite } from "./kobold-shieldbearer/sprite.js";
import { koboldSwordsmanVisual } from "./kobold-swordsman/animation.js";
import { koboldSprite } from "./kobold-swordsman/sprite.js";
import { trainingDummyVisual } from "./training-dummy/animation.js";
import { trainingDummySprite } from "./training-dummy/sprite.js";
import { boarVisual } from "./wild-boar/animation.js";
import { boarSprite } from "./wild-boar/sprite.js";
import { cairnWolfVisual } from "./cairn-wolf/animation.js";
import { cairnWolfSprite } from "./cairn-wolf/sprite.js";
import { oldTuskerVisual } from "./old-tusker/animation.js";
import { oldTuskerSprite } from "./old-tusker/sprite.js";
import { paleLurkerVisual } from "./pale-lurker/animation.js";
import { paleLurkerSprite } from "./pale-lurker/sprite.js";
import { wardenVisual } from "./quarry-warden/animation.js";
import { wardenSprite } from "./quarry-warden/sprite.js";

/** The overworld's pictures. */
export interface EnemySprite {
  sizeTiles: number;
  /** The row its head's top (horns, comb or shell) is on in every view: the "!" goes just over it. */
  headTopPx: number;
  /** The side view, facing right. */
  draw: SpriteDraw;
  /** The other views, the quarter ones turned to the right too. A view without one shows the side. */
  views?: Partial<Record<Exclude<SpriteView, "side">, SpriteDraw>>;
}

export interface EnemyLook {
  battle: Visual<any>;
  sprite: EnemySprite;
  npc?: NpcId;
}

export const ENEMY_LOOKS: Record<EnemyId, EnemyLook> = {
  "wild-boar": { battle: boarVisual, sprite: boarSprite },
  "kobold-swordsman": { battle: koboldSwordsmanVisual, sprite: koboldSprite },
  "kobold-greatsword": { battle: koboldGreatswordVisual, sprite: koboldGreatswordSprite },
  "kobold-shieldbearer": { battle: koboldShieldbearerVisual, sprite: koboldShieldbearerSprite },
  "goblin-warlock": { battle: goblinVisual, sprite: goblinSprite },
  "grey-wolf": { battle: wolfVisual, sprite: wolfSprite },
  "bog-lurker": { battle: lurkerVisual, sprite: lurkerSprite },
  "training-dummy": { battle: trainingDummyVisual, sprite: trainingDummySprite },
  bram: { battle: personEnemyVisual, sprite: bramSprite, npc: "bram" },
  chicken: { battle: chickenVisual, sprite: chickenSprite },
  "quarry-warden": { battle: wardenVisual, sprite: wardenSprite },
  "old-tusker": { battle: oldTuskerVisual, sprite: oldTuskerSprite },
  "cairn-wolf": { battle: cairnWolfVisual, sprite: cairnWolfSprite },
  "pale-lurker": { battle: paleLurkerVisual, sprite: paleLurkerSprite },
};

export function byEnemy<T>(f: (look: EnemyLook, id: EnemyId) => T): Record<EnemyId, T> {
  const entries = Object.entries(ENEMY_LOOKS).map(([id, look]) => [id, f(look, id as EnemyId)]);
  return Object.fromEntries(entries) as Record<EnemyId, T>;
}
