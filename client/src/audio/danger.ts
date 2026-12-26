/**
 * What a danger move sounds like, over its wind-up's own sounds: a foe's cry as it starts one (a boar's shriek, a
 * Kobold's roar, a lurker's deep bellow), and for anyone's charged swing a deep ring the moment it's charged. Sound and pose only, no marker.
 */
import { ChargeAttack, Enemy, FIXED_DT, LungeAttack, SlamAttack, type Entity, type SwingData, type World } from "@infinite-tower/shared";
import type { SoundName } from "./sounds.js";

type Once = (what: string, beganAt: number, sound: SoundName) => void;

/** The fight step a swing began on: its clock stands still while it's held charging. */
export const swingBegan = (steps: number, swing: SwingData): number => steps - swing.step - swing.charge;

/** The fight step a swing became charged on. */
function chargedAt(steps: number, swing: SwingData, chargeTime: number): number {
  const heldOn = swing.charge - Math.round(chargeTime / FIXED_DT);
  return steps - Math.max(0, swing.step - (swing.driveAt - 1)) - heldOn;
}

export function hearDanger(world: World, e: Entity, swing: SwingData | null, steps: number, once: Once): void {
  const enemy = world.get(e, Enemy);
  if (swing?.move && enemy) once("danger", swingBegan(steps, swing), "danger-roar");
  if (swing?.danger && swing.move) once("charged", chargedAt(steps, swing, swing.move.chargeTime), "charged");
  const slam = world.get(e, SlamAttack);
  if (enemy && slam?.danger && enemy.state === "slamWindup") {
    once("surge", steps - Math.round(enemy.stateTime / FIXED_DT), "lurker-surge");
  }
  // Not a danger move, but its own tell all the same: a boar bristling at a masher snorts as it does.
  const lunge = world.get(e, LungeAttack), bristle = lunge?.def.bristle;
  if (bristle && lunge!.wary >= bristle.reactTime) {
    once("bristle", steps - Math.round((lunge!.wary - bristle.reactTime) / FIXED_DT), "boar-snort");
  }
  const rush = world.get(e, ChargeAttack);
  if (enemy && rush?.danger && enemy.state === "chargeWindup") {
    once("gore", steps - Math.round(enemy.stateTime / FIXED_DT), "boar-gore");
  }
}
