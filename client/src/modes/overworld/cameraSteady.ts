/**
 * Keeps the camera steady while it makes room (cameraRoom.ts): it leaves alone what's only in the way for a moment (a
 * post walked past), comes in quickly once something stays there, waits a little after the way clears (a gap between
 * two houses doesn't send it out and in again) and then goes back out slowly. It never starts or stops with a jolt.
 */
import type { CameraRoom } from "./cameraRoom.js";
import type { Orbit } from "./lens.js";

export const STEADY = {
  /** In the way for less than this, a thing is ignored. */
  briefTime: 0.1,
  /** Clear for less than this, the camera stays where it is. */
  holdTime: 0.5,
  /** About how long it takes to come in, and to go back out. */
  inTime: 0.3,
  outTime: 0.75,
} as const;

/** One number of the room, as how tight it is (more: nearer, higher), followed smoothly. */
export interface Follow { value: number; speed: number }

/** A critically damped spring: smooth from any start, never past its goal, the same at any frame rate. */
export function follow(f: Follow, goal: number, time: number, dt: number): void {
  const rate = 2 / time, decay = Math.exp(-rate * dt), off = f.value - goal, push = (f.speed + rate * off) * dt;
  f.value = goal + (off + push) * decay;
  f.speed = (f.speed - rate * push) * decay;
}

/** The camera as drawn: its angle over the walker, how far out it is, and its shift (see CameraRoom). */
export interface CameraSteady {
  step(room: CameraRoom, wish: Pick<Orbit, "pitchRad" | "distanceTiles">, dt: number, fresh: boolean): CameraRoom;
}

export function cameraSteady(): CameraSteady {
  let time = 0, seen: { time: number; tight: [number, number, number] }[] = [], heldTo: typeof seen = [];
  let lastPitch = NaN, lastFar = NaN;
  const still = (): Follow => ({ value: 0, speed: 0 }), lift = still(), pull = still(), shift = still();
  /** The tightest it has been over the hold, of what lasted longer than a moment. */
  const goalFor = (room: CameraRoom): [number, number, number] => {
    seen.push({ time, tight: [room.pitchRad, -Math.log(room.distanceTiles), room.shiftTiles] });
    seen = after(seen, time - STEADY.briefTime);
    heldTo.push({ time, tight: per((k) => Math.min(...seen.map((s) => s.tight[k]!))) });
    // It takes a moment before what comes after a gap counts.
    heldTo = after(heldTo, time - STEADY.holdTime - STEADY.briefTime);
    return per((k) => Math.max(...heldTo.map((s) => s.tight[k]!)));
  };
  return {
    step(room, { pitchRad, distanceTiles }, dt, fresh) {
      time += dt;
      if (fresh) { seen = []; heldTo = []; }
      const [floorRad, nearness, shifted] = goalFor(room), far = Math.log(distanceTiles);
      const lifted = Math.max(0, floorRad - pitchRad), pulled = Math.max(0, far + nearness);
      const goals = [[lift, lifted], [pull, pulled], [shift, shifted]] as const;
      if (fresh) {
        for (const [f, goal] of goals) Object.assign(f, { value: goal, speed: 0 });
      } else {
        // Tilted or zoomed by the player while something is in the way, it stays where it has to be.
        if (lifted > 0) lift.value = Math.max(0, lift.value - (pitchRad - lastPitch));
        if (pulled > 0) pull.value = Math.max(0, pull.value + far - lastFar);
        for (const [f, goal] of goals) {
          follow(f, goal, goal > f.value ? STEADY.inTime : STEADY.outTime, dt);
        }
      }
      lastPitch = pitchRad;
      lastFar = far;
      return {
        pitchRad: pitchRad + Math.max(0, lift.value),
        distanceTiles: distanceTiles * Math.exp(-Math.max(0, pull.value)),
        shiftTiles: shift.value,
      };
    },
  };
}

const per = (of: (k: number) => number): [number, number, number] => [of(0), of(1), of(2)];

/** What was seen since `from`, and the one before it: what still held then. */
function after<T extends { time: number }>(list: T[], from: number): T[] {
  const first = list.findIndex((s) => s.time > from);
  return first <= 1 ? list : list.slice(first - 1);
}
