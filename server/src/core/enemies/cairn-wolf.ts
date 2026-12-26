import { chaseOnSight } from "../overworld/behaviors/chase.js";
import { encounterOnTouch } from "../overworld/behaviors/touch.js";
import { wander } from "../overworld/behaviors/wander.js";
import { GREY_WOLF } from "./grey-wolf.js";
import type { Enemy } from "./index.js";

const { pounce } = GREY_WOLF.def.attacks;

/** The moor's wolf: it circles wider and slower, then leaps from further out, and seldom waits long before the next leap. Its
 * wind-up is longer than the grey wolf's, since the leap crosses more ground. */
export const CAIRN_WOLF: Enemy = {
  ...GREY_WOLF,
  def: {
    ...GREY_WOLF.def,
    id: "cairn-wolf",
    name: "Cairn Wolf",
    maxHp: 110,
    walkSpeed: 5,
    poise: 40,
    attacks: {
      pounce: {
        ...pounce!, circleM: 5.2, circleSpeed: 2.8, leapFromM: 7.2, windup: 0.75, lockAt: 0.25, speed: 15.5, active: 0.42,
        cooldown: 0.6, cooldownSpread: 0.9, damage: 18, missRecover: 1.3,
        // It has seen mashers before: two swings in a row and it's wary, and it stays so longer than the grey wolf.
        wary: { ...pounce!.wary!, after: 2, chance: 1, calmTime: 4 },
      },
    },
  },
  drops: [
    { item: "cairn-wolf-essence", chance: 1, count: 1 },
    { item: "wolf-pelt", chance: 0.5, count: 1 },
    { item: "wolf-fang", chance: 0.8, count: 1 },
  ],
  treasure: { uncommon: 0.06, rare: 0.018, epic: 0.005, legendary: 0.0012, unique: 0.0002 },
  overworld: () => [
    wander({ speed: 2 }),
    chaseOnSight({ range: 6, noticeTime: 0.6, speed: 4.4 }),
    encounterOnTouch({ range: 0.9 }),
  ],
};
