import { chaseOnSight } from "../overworld/behaviors/chase.js";
import { encounterOnTouch } from "../overworld/behaviors/touch.js";
import { wander } from "../overworld/behaviors/wander.js";
import { WILD_BOAR } from "./wild-boar.js";
import type { Enemy } from "./index.js";

const { lunge, charge } = WILD_BOAR.def.attacks;

/** A huge old orchard boar: slow to turn and hard to stagger. It gores where it stands, over and over, and when it does
 * charge it always means it: the danger rush, a long wind-up that no block stops, and a long opening when it misses. */
export const OLD_TUSKER: Enemy = {
  ...WILD_BOAR,
  def: {
    ...WILD_BOAR.def,
    id: "old-tusker",
    name: "Old Tusker",
    maxHp: 260,
    walkSpeed: 2.6,
    turnRate: 2.2,
    knockbackFactor: 0.4,
    poise: 60,
    attacks: {
      lunge: { ...lunge!, triggerDist: 3, windup: 0.8, recover: 0.65, damage: 20, cooldown: 0.35 },
      charge: {
        ...charge!, minDist: 6, windup: 1.3, cooldown: 7, firstDelay: 4,
        danger: { ...charge!.danger!, windup: 1.6, missOpenTime: 1.2, chance: 1, cooldown: 7, firstDelay: 4 },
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
