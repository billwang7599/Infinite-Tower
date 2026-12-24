/**
 * Getting back to the server after the connection dropped mid-fight: the server holds the fighter's seat a while
 * (HOLD_SEAT_MS on the server), so the game tries again by itself, within that time, before giving up.
 */
import { NotLoggedInError } from "./net.js";

/** Inside the server's 30 seconds, so the last try can still land in the fight. */
export const RECONNECT_FOR_MS = 25_000;
export const RECONNECT_GAP_MS = 1500;

export interface ReconnectTiming {
  forMs: number;
  gapMs: number;
  nowMs: () => number;
  sleep: (ms: number) => Promise<void>;
}

const REAL_TIMING: ReconnectTiming = {
  forMs: RECONNECT_FOR_MS, gapMs: RECONNECT_GAP_MS, nowMs: () => performance.now(),
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
};

/** What `connect` gave on its first success, or null once the time is spent (or the login is gone). */
export async function reconnect<T>(
  connect: () => Promise<T>, timing: ReconnectTiming = REAL_TIMING,
): Promise<T | null> {
  const untilMs = timing.nowMs() + timing.forMs;
  while (timing.nowMs() < untilMs) {
    try {
      return await connect();
    } catch (err) {
      if (err instanceof NotLoggedInError) return null;
    }
    await timing.sleep(timing.gapMs);
  }
  return null;
}
