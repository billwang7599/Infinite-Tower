/**
 * After joining, the title stays over the world until the ground round the player is built (built bit by bit under
 * it, never all in one frame), but never longer than this: past it, any ground still missing is built at once.
 */
export const GROUND_WAIT_CAP_TIME = 8;

export const groundSettled = (built: boolean, waitedTime: number): boolean =>
  built || waitedTime >= GROUND_WAIT_CAP_TIME;
