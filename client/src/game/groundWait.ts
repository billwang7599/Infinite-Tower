import type { Mode } from "./transition.js";

/**
 * After joining, the title stays over the world until the ground round the player is built (built bit by bit under
 * it, never all in one frame), but never longer than this: past it, any ground still missing is built at once.
 */
export const GROUND_WAIT_CAP_TIME = 8;

/** Back in a fight (a reload mid-fight), the overworld's ground isn't built or shown till after it: no wait. */
export const groundSettled = (built: boolean, waitedTime: number, mode: Mode | null = "overworld"): boolean =>
  built || mode === "battle" || waitedTime >= GROUND_WAIT_CAP_TIME;
