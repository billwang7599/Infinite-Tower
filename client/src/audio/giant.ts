/**
 * A giant's own sounds, over its wind-up's rumble (ENEMY_SOUNDS): a roar as it starts its danger move, and a deep
 * crack when one of its parts breaks. Sound and pose only, no marker.
 */
import { Enemy, FIXED_DT, Giant, giantMove, type Entity, type World } from "@infinite-tower/shared";
import type { SoundName } from "./sounds.js";

type Once = (what: string, beganAt: number, sound: SoundName, more?: { rate?: number; gain?: number }) => void;

export function hearGiant(world: World, e: Entity, steps: number, once: Once): void {
  const giant = world.get(e, Giant), enemy = world.get(e, Enemy);
  if (!giant || !enemy || enemy.state !== "giantWindup") return;
  const began = steps - Math.round(enemy.stateTime / FIXED_DT);
  if (giantMove(giant)?.danger) once("giant-danger", began, "danger-roar", { rate: 0.6, gain: 1.4 });
}

/** A part breaking: stone cracking, low. */
export const PART_BREAK_CUE = { sound: "guard-break" as const, rate: 0.5, gain: 1.5 };
