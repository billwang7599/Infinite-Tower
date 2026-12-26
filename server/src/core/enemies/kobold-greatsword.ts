import { chaseOnSight } from "../overworld/behaviors/chase.js";
import { encounterOnTouch } from "../overworld/behaviors/touch.js";
import { wander } from "../overworld/behaviors/wander.js";
import type { Enemy } from "./index.js";
import { KOBOLD_SWORDSMAN } from "./kobold-swordsman.js";

// The Swordsman's own: it doesn't read strings of swings.
const { read: _read, ...WEAPON } = KOBOLD_SWORDSMAN.def.attacks.weapon!;

export const KOBOLD_GREATSWORD: Enemy = {
  def: {
    ...KOBOLD_SWORDSMAN.def,
    id: "kobold-greatsword",
    name: "Kobold Greatsword",
    // Its danger move is a charged sweep from its sword side, held low and back.
    attacks: { weapon: { ...WEAPON, danger: { ...WEAPON.danger!, way: "rl", chargeTime: 0.25 } } },
    wielder: { hands: { rightHand: "kobold-greatsword", oneHanded: true }, armReachM: 0.8 },
    // It never dodges a bolt, but now and then reads a charged heavy and lumbers out of its way, less often.
    sidestep: { chance: 0, reactTime: 0.3, leadTime: 0.1, speed: 6.5, stepTime: 0.35, danger: { chance: 0.2, reactTime: 0.35 } },
  },
  drops: [{ item: "kobold-greatsword-essence", chance: 1, count: 1 }],
  treasure: { uncommon: 0.06, rare: 0.02, epic: 0.005, legendary: 0.0015, unique: 0.0003 },
  overworld: () => [
    wander({ speed: 1.2 }),
    chaseOnSight({ range: 4, noticeTime: 0.6, speed: 3 }),
    encounterOnTouch({ range: 0.9 }),
  ],
};
