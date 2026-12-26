import { chaseOnSight } from "../overworld/behaviors/chase.js";
import { encounterOnTouch } from "../overworld/behaviors/touch.js";
import { wander } from "../overworld/behaviors/wander.js";
import { BOG_LURKER } from "./bog-lurker.js";
import type { Enemy } from "./index.js";

const { slam } = BOG_LURKER.def.attacks;

/** A lurker that fights the other way round: it spins at anyone who comes round its side, near or far, and slams quicker
 * than its bog cousin but for less. */
export const PALE_LURKER: Enemy = {
  ...BOG_LURKER,
  def: {
    ...BOG_LURKER.def,
    id: "pale-lurker",
    name: "Pale Lurker",
    maxHp: 230,
    walkSpeed: 1.9,
    turnRate: 1.8,
    poise: 85,
    attacks: {
      slam: {
        ...slam!, windup: 1.1, recover: 1.25, damage: 30, cooldown: 0.6,
        sweep: { ...slam!.sweep!, belowDot: 0.7, windup: 0.85, recover: 0.9, damage: 24 },
      },
    },
  },
  drops: [
    { item: "pale-lurker-essence", chance: 1, count: 1 },
    { item: "lurker-scale", chance: 0.8, count: 2 },
    { item: "bog-pearl", chance: 0.12, count: 1 },
  ],
  treasure: { uncommon: 0.08, rare: 0.028, epic: 0.008, legendary: 0.002, unique: 0.0004 },
  overworld: () => [
    wander({ speed: 0.9, maxDist: 3 }),
    chaseOnSight({ range: 4, noticeTime: 0.8, speed: 2.6 }),
    encounterOnTouch({ range: 1 }),
  ],
};
