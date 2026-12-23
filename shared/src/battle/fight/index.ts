// The arena fight, "@infinite-tower/shared/fight". Its own entry point because it brings Rapier (a few MB), so the
// title screen's bundle and the rest of the server don't load it.
export { aimOf } from "./aim.js";
export { STOP_DIST as ENEMY_STOP_DIST } from "./behaviors/brain.js";
export { GROUP } from "./behaviors/group.js";
export { Fight } from "./fight.js";
export type { FightEvent, FightOutcome, FightState } from "./context.js";
export { LEAVING_LOSES, MAX_FIGHT_TIME, playerResult, type PlayerResult } from "./outcome.js";
export { initPhysics } from "./physics/init.js";
export { SEPARATION_SPEED } from "./physics/move.js";
export { takeCore } from "./player/use.js";
export {
  DUEL_STARTS, ENEMY_START, ENEMY_START_YAW, joinStart, PLAYER_START, type EnemySetup, type FightSetup,
  type PlayerSetup,
} from "./setup.js";
export { chant, releaseChant, startCast } from "./skills/skilled.js";
export { blocking } from "./weapons/defend.js";
export { charging, CHARGED_HEAVY, DANGER_LIVE_TIME } from "./weapons/danger.js";
export { BURST, burstSpeed, burstSpeedAt, enemyBurst, type BurstKind, type SwingBurst } from "./weapons/burst.js";
export { inRally, RALLY, rallyRecoilTime } from "./weapons/rally.js";
export { MEET, meetKind } from "./weapons/meet.js";
export { staminaCap, WEAR } from "./weapons/wear.js";
export { entersAt, landsAt, launchAt } from "./weapons/projectile.js";
export type { FightSnapshot } from "./state.js";
export { HIT_FLASH_TIME } from "./combat.js";
