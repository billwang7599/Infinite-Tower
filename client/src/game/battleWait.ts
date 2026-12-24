/**
 * Into a fight, the screen stays black after the switch until the arena's shaders are ready and it has drawn a few
 * quick frames, so no long frame (a first fight's compiles) lands in the fade; but never longer than the cap.
 */
export const BATTLE_WAIT_CAP_TIME = 3;
/** Quick frames in a row of a ready arena before the fade. */
export const SETTLED_FRAMES = 2;
/** A frame at least this long isn't quick. */
export const SETTLED_FRAME_MS = 50;

export interface BattleWait {
  waitedTime: number;
  settledFrames: number;
}

export const startBattleWait = (): BattleWait => ({ waitedTime: 0, settledFrames: 0 });

/** One frame of `frameMs` waited, the arena `ready` through it: true once the fade may go on. */
export function battleSettled(wait: BattleWait, ready: boolean, frameMs: number): boolean {
  wait.waitedTime += frameMs / 1000;
  wait.settledFrames = ready && frameMs < SETTLED_FRAME_MS ? wait.settledFrames + 1 : 0;
  return wait.settledFrames >= SETTLED_FRAMES || wait.waitedTime >= BATTLE_WAIT_CAP_TIME;
}
