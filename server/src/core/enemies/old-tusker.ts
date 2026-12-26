import { chaseOnSight } from "../overworld/behaviors/chase.js";
import { encounterOnTouch } from "../overworld/behaviors/touch.js";
import { wander } from "../overworld/behaviors/wander.js";
import { WILD_BOAR } from "./wild-boar.js";
import type { Enemy } from "./index.js";

const { lunge, charge } = WILD_BOAR.def.attacks;

/**
 * A huge old orchard boar, the first beast that has to be read rather than out-swung. It never paws the ground: every
 * rush is the danger rush, rearing up first, that no block stops, and it opens with it, so that's the first thing you
 * learn. Stepped aside from, it takes a long time to turn round. Its gore is slow and heavy, and leaves it open after.
 */
export const OLD_TUSKER: Enemy = {
  ...WILD_BOAR,
  def: {
    ...WILD_BOAR.def,
    id: "old-tusker",
    name: "Old Tusker",
    maxHp: 260,
    radius: 1.05,
    walkSpeed: 2.6,
    turnRate: 1.9,
    knockbackFactor: 0.4,
    poise: 60,
    staggerTime: 1.2,
    attacks: {
      lunge: { ...lunge!, triggerDist: 3, windup: 0.85, recover: 1, damage: 24, cooldown: 0.5 },
      charge: {
        ...charge!, minDist: 3, range: 2.1, windup: 1.3, speed: 16, recover: 1, stunTime: 2.6, cooldown: 6, firstDelay: 1,
        danger: { ...charge!.danger!, windup: 1.6, missOpenTime: 1.2, chance: 1, cooldown: 6, firstDelay: 1 },
      },
    },
  },
  drops: [
    { item: "old-tusker-essence", chance: 1, count: 1 },
    { item: "boar-meat", chance: 0.9, count: 2 },
    { item: "boar-tusk", chance: 0.6, count: 1 },
  ],
  treasure: { uncommon: 0.06, rare: 0.02, epic: 0.005, legendary: 0.0012, unique: 0.0002 },
  overworld: () => [
    wander({ speed: 1.1 }),
    chaseOnSight({ range: 3.5, noticeTime: 0.8, speed: 2.8 }),
    encounterOnTouch({ range: 1 }),
  ],
};
