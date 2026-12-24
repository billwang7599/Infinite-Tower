/**
 * Keeps the camera steady while it makes room (cameraRoom.ts): it leaves alone what's only in the way for a moment (a
 * post walked past), comes in quickly once something stays there, waits a little after the way clears (a gap between
 * two houses doesn't send it out and in again) and then goes back out slowly. It never starts or stops with a jolt.
 */
import { CAMERA_DISTANCE } from "./facing.js";
import type { CameraRoom } from "./cameraRoom.js";

export const STEADY = {
  /** In the way for less than this, a thing is ignored. */
  briefTime: 0.12,
  /** Clear for less than this, the camera stays where it is. */
  holdTime: 0.5,
  /** About how long it takes to come in, and to go back out. */
  inTime: 0.28,
  outTime: 0.75,
} as const;

/** One number of the room, as how tight it is (more: nearer, higher), followed smoothly. */
interface Follow { value: number; speed: number }

/** A critically damped spring: smooth from any start, never past its goal, the same at any frame rate. */
export function follow(f: Follow, goal: number, time: number, dt: number): void {
  const rate = 2 / time, decay = Math.exp(-rate * dt), off = f.value - goal, push = (f.speed + rate * off) * dt;
  f.value = goal + (off + push) * decay;
  f.speed = (f.speed - rate * push) * decay;
}

/** The camera as drawn: its angle over the ground, the furthest out it may be, and its shift (see CameraRoom). */
export interface CameraSteady {
  step(room: CameraRoom, pitchRad: number, dt: number, fresh: boolean): CameraRoom;
}

const FREE = Math.log(CAMERA_DISTANCE.maxTiles);

export function cameraSteady(): CameraSteady {
  let time = 0, seen: { time: number; tight: [number, number, number] }[] = [], heldTo: typeof seen = [];
  let lastPitch = NaN;
  const lift: Follow = { value: 0, speed: 0 }, pull: Follow = { value: 0, speed: 0 }, shift: Follow = { value: 0, speed: 0 };
  /** The tightest it has been over the hold, of what lasted longer than a moment. */
  const goalFor = (room: CameraRoom): [number, number, number] => {
    seen.push({ time, tight: [room.pitchRad, FREE - Math.log(room.distanceTiles), room.shiftTiles] });
    seen = after(seen, time - STEADY.briefTime);
    heldTo.push({ time, tight: per((k) => Math.min(...seen.map((s) => s.tight[k]!))) });
    // It takes a moment before what comes after a gap counts.
    heldTo = after(heldTo, time - STEADY.holdTime - STEADY.briefTime);
    return per((k) => Math.max(...heldTo.map((s) => s.tight[k]!)));
  };
  return {
    step(room, pitchRad, dt, fresh) {
      time += dt;
      if (fresh) { seen = []; heldTo = []; }
      const [floorRad, pulled, shifted] = goalFor(room), lifted = Math.max(0, floorRad - pitchRad);
      if (fresh) {
        for (const [f, goal] of [[lift, lifted], [pull, pulled], [shift, shifted]] as const) { f.value = goal; f.speed = 0; }
      } else {
        // Tilted by the player while it has to be up, it stays at the angle it's at.
        if (lifted > 0) lift.value = Math.max(0, lift.value - (pitchRad - lastPitch));
        for (const [f, goal] of [[lift, lifted], [pull, pulled], [shift, shifted]] as const) {
          follow(f, goal, goal > f.value ? STEADY.inTime : STEADY.outTime, dt);
        }
      }
      lastPitch = pitchRad;
      return {
        pitchRad: pitchRad + Math.max(0, lift.value),
        distanceTiles: Math.exp(FREE - Math.max(0, pull.value)),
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
