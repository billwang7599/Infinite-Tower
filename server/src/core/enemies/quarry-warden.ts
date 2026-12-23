import { BASE_STATS, type GiantDef } from "@infinite-tower/shared";
import { QUARRY_ARENA } from "../world/arenas.js";
import type { Enemy } from "./index.js";

/**
 * The first giant, the first floor's guardian (only by a cheat for now): cut pad stone from the Old Quarry where soul
 * pooled thick and stood up as a warden. About four players tall. Its legs bring it down when broken, its fist is
 * only open after it hammers, and its core only while it's down.
 */
const WARDEN: GiantDef = {
  parts: [
    { id: "leftLeg", x: -0.95, z: 0.3, radiusM: 1, hp: 240, damageFactor: 1, open: "always", downs: true },
    { id: "rightLeg", x: 0.95, z: 0.3, radiusM: 1, hp: 240, damageFactor: 1, open: "always", downs: true },
    { id: "fist", x: 0.4, z: 2.3, radiusM: 0.9, hp: 160, damageFactor: 1.3, open: { after: "hammer" } },
    { id: "core", x: 0, z: 1.4, radiusM: 1, hp: 0, damageFactor: 2, open: "down" },
  ],
  bodyDamageFactor: 0.7,
  partReachM: 1.6,
  moves: [
    // Rears up and stamps: a ring all round. It answers anyone hugging its legs.
    {
      id: "stomp", fromM: 0, toM: 2.7, minDot: -1, windup: 1.4, lockAt: 0, live: 0.15, recover: 0.9,
      shape: { kind: "ring", innerM: 0, outerM: 5.5, minDot: -1 }, damage: 40, knockback: 0,
      danger: { missOpenTime: 0.5 }, cooldown: 6, firstDelay: 4, needs: ["leftLeg", "rightLeg"], slam: true,
    },
    // The right fist raised high and brought down on a spot ahead; it stays planted a moment after.
    {
      id: "hammer", fromM: 2.6, toM: 4.4, minDot: 0.6, windup: 1.3, lockAt: 0.35, live: 0.15, recover: 1.3,
      shape: { kind: "circle", aheadM: 2.5, radiusM: 1.7 }, damage: 30, knockback: 12,
      cooldown: 2.5, firstDelay: 1, needs: ["fist"], again: { belowHpShare: 0.5, windup: 0.9 }, slam: true,
    },
    // The long left arm swept across in front, over anyone right under it.
    {
      id: "sweep", fromM: 2.6, toM: 5.4, minDot: 0.3, windup: 1, lockAt: 0.3, live: 0.18, recover: 0.8,
      shape: { kind: "ring", innerM: 2.9, outerM: 5.6, minDot: -0.2 }, damage: 20, knockback: 9,
      cooldown: 3, firstDelay: 1.5,
    },
  ],
  restTime: 1.1, downTime: 4.5,
  limpFactor: 0.6,
  rage: { belowHpShare: 0.5, cooldownFactor: 0.75 },
};

export const QUARRY_WARDEN: Enemy = {
  def: {
    id: "quarry-warden",
    name: "Quarry Warden",
    maxHp: 1600,
    stats: { ...BASE_STATS, skillpower: 0, healthRegen: 0 },
    radius: 1.6,
    heightM: 5.6,
    walkSpeed: 1.6,
    turnRate: 1.3,
    knockbackFactor: 0,
    poise: 1000,
    poiseRegen: 0,
    staggerTime: 1,
    keepAway: { nearM: 0, farM: 3 },
    attacks: { giant: WARDEN },
  },
  drops: [],
  treasure: {},
  overworld: () => [],
  arena: QUARRY_ARENA,
};
