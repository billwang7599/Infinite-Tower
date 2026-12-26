import { setMotionClips } from "../../src/visuals/battle/clips/clip.js";

/** Runs `check` with the swings made in code (as `?motion=code`), for tests of that motion's own shape. */
export function inCodeMotion(check: () => void): void {
  setMotionClips(false);
  try {
    check();
  } finally {
    setMotionClips(true);
  }
}
