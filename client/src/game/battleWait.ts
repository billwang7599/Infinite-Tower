/**
 * Into a fight, the screen stays black after the switch until the arena's shaders are ready and it has drawn a few
 * quick frames, so no long frame (a first fight's compiles, or a new foe's) lands in the fade; but never longer
 * than the cap.
 */
export const BATTLE_WAIT_CAP_TIME = 3;
/** Quick frames in a row of a ready arena before the fade. */
export const SETTLED_FRAMES = 2;
/** A frame at least this long isn't quick: a stall (a compile), not a slow machine's steady pace. */
export const SETTLED_FRAME_MS = 100;

export interface BattleWait {
  /** Since the switch's own frame: building the arena isn't what the cap guards against. */
  waitedTime: number;
  settledFrames: number;
  frames: number;
}

export const startBattleWait = (): BattleWait => ({ waitedTime: 0, settledFrames: 0, frames: 0 });

/** One frame of `frameMs` waited, the arena `ready` through it: true once the fade may go on. */
export function battleSettled(wait: BattleWait, ready: boolean, frameMs: number): boolean {
  if (wait.frames++ > 0) wait.waitedTime += frameMs / 1000;
  wait.settledFrames = ready && frameMs < SETTLED_FRAME_MS ? wait.settledFrames + 1 : 0;
  return wait.settledFrames >= SETTLED_FRAMES || wait.waitedTime >= BATTLE_WAIT_CAP_TIME;
}
