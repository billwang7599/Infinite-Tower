import type { PlayerInputData, Strike, SwingDir } from "@infinite-tower/shared";
import type { Flick, Polled } from "../../core/actions.js";
import type { Aiming } from "./aim.js";

type Pressed = Polled["pressed"][number];

const ATTACKS: Partial<Record<Pressed, Strike>> = { lightAttack: "light", heavyAttack: "heavy", stab: "stab" };
// A flick aims the swing from the side it moves toward: down, the rising cut.
const FLICK_WAYS: Record<Flick, SwingDir> = { right: "rl", down: "bt", left: "lr", up: "tb" };

export const pickedWay = (polled: Polled, was: SwingDir): SwingDir =>
  polled.flicks.map((flick) => FLICK_WAYS[flick]).at(-1) ?? was;

/** The keys (and mouse) -> the player's input, in world space, so the fight never needs to know about the camera. */
export function readPlayerInput(polled: Polled, yaw: number, way: SwingDir, input: PlayerInputData, aim: Aiming): void {
  const { x: right, z: forward } = polled.move;
  const sin = Math.sin(yaw), cos = Math.cos(yaw);
  // Camera forward = (sin, cos), right = (cos, -sin).
  input.moveX = right * cos + forward * sin;
  input.moveZ = -right * sin + forward * cos;
  input.aimX = aim.x;
  input.aimZ = aim.z;
  input.aimAt = aim.at;
  input.jump = polled.held.has("jump");
  input.attack = polled.pressed.flatMap((action) => ATTACKS[action] ?? []).at(-1) ?? null;
  input.attackHeld = polled.held.has("lightAttack");
  // A drag button held to turn the camera isn't a heavy held.
  input.heavyHeld = polled.held.has("heavyAttack") && !polled.dragging;
  // A tap shorter than a step still dodges.
  const tapped = (action: Pressed) => polled.pressed.includes(action) || polled.held.has(action);
  input.dodge = tapped("dodge");
  input.block = tapped("block");
  input.switchHand = tapped("switchHand");
  input.way = way;
}
