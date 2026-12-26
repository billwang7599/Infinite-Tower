/**
 * The player's burst (fight/weapons/burst.ts): tap the dodge key to dash; keep holding it to run on after the dash
 * until it's let go. An attack pressed in a dash (once its i-frames are over) or a run starts at once, carrying the
 * speed into the strike.
 */
import type { Entity, World } from "../../../core/ecs.js";
import { approach } from "../../../core/math.js";
import { dodgeCost, walkPace } from "../../../items/burden.js";
import { Body, type PlayerData, type StaminaData } from "../../components.js";
import type { PlayerInputData } from "../../input.js";
import { PLAYER } from "../../player.js";
import { moveSpeed, type Stats } from "../../stats.js";
import { spend } from "../combat.js";
import { BURST, burstOf, dashSpeedAt, type BurstKind, type SwingBurst } from "../weapons/burst.js";

/** Below this much of the move key (0 to 1) there's no run. */
const MIN_RUN_INPUT = 0.2;

const pastIframes = (player: PlayerData): boolean => player.actionTime >= PLAYER.dodge.iframeEnd;

/** The burst an attack would start in now: in a dash past its i-frames, or in a run. */
export function burstKindOf(player: PlayerData): BurstKind | null {
  if (player.action === "run") return "run";
  return player.action === "dodge" && pastIframes(player) ? "dash" : null;
}

/**
 * A sword's attack pressed in a dash's i-frames waits for them to end: it stays buffered till then, never sooner. (One
 * pressed before the dash was dropped as it started: the dodge went first.)
 */
export function keepBurstBuffer(player: PlayerData, melee: boolean): void {
  if (melee && player.action === "dodge" && !pastIframes(player) && player.attackBuffer > 0) {
    player.attackBuffer = Math.max(player.attackBuffer, PLAYER.inputBuffer);
  }
}

/** The burst a strike starts with now, or null standing (call before the strike changes the action). */
export function burstForStrike(world: World, e: Entity, player: PlayerData, input: PlayerInputData): SwingBurst | null {
  const kind = burstKindOf(player);
  if (kind === null) return null;
  const v = world.require(e, Body).vel, speed = Math.hypot(v.x, v.z);
  const move = speed > 0 ? { x: v.x / speed, z: v.z / speed } : player.actionDir;
  return burstOf(kind, speed, move, { x: input.aimX, z: input.aimZ });
}

/** The run's stamina a second: a heavier burden costs more, as its dodge does. Null: too loaded to run. */
export function runStaminaPerSec(player: PlayerData): number | null {
  const cost = dodgeCost(player.burden);
  return cost === null ? null : BURST.run.staminaPerSec * cost / PLAYER.dodge.cost;
}

const moving = (input: PlayerInputData): boolean => Math.hypot(input.moveX, input.moveZ) >= MIN_RUN_INPUT;

/** As a dash ends: run on if the dodge key is still held, a way is pressed and there's stamina left. */
export function runsOn(player: PlayerData, input: PlayerInputData, stamina: StaminaData): boolean {
  return input.dodge && moving(input) && stamina.value > 0 && runStaminaPerSec(player) !== null;
}

/** A step of the run: toward the move keys at the run's speed, paying for it; it ends when any of that stops. */
export function run(
  world: World, e: Entity, player: PlayerData, input: PlayerInputData, stamina: StaminaData, stats: Stats, dt: number,
): void {
  const v = world.require(e, Body).vel, perSec = runStaminaPerSec(player);
  if (!input.dodge || !moving(input) || stamina.value <= 0 || perSec === null) {
    player.action = "none";
    return;
  }
  const len = Math.max(1, Math.hypot(input.moveX, input.moveZ)), x = input.moveX / len, z = input.moveZ / len;
  const speed = moveSpeed(BURST.run.speed, stats) * walkPace(player.burden), accel = BURST.run.accel * dt;
  v.x = approach(v.x, x * speed, accel);
  v.z = approach(v.z, z * speed, accel);
  player.actionDir = { x, z };
  spend(stamina, perSec * dt);
}

/** A dash's speed, at the player's agility, `time` seconds in. */
export const dashSpeed = (time: number, stats: Stats): number => moveSpeed(dashSpeedAt(time), stats);
