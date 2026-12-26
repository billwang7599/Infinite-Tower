/**
 * How the overworld's camera frames you and whoever you're talking to, between the two busts and over the box: it looks
 * at the middle of you two instead of at you; standing in line with it, it looks down more, so the nearer one doesn't
 * hide the other; and in a tight spot, where it can't stand further back, it takes in a wider view. It never turns.
 */
import { clamp, distXZ, type Vec2 } from "@infinite-tower/shared";
import { follow, type Follow } from "./cameraSteady.js";
import { orbitBack } from "../orbit.js";

const DEG = Math.PI / 180;

export const TALK = {
  /** About how long it takes to go to them, and back to you. */
  easeTime: 0.35,
  /** As far down as it looks, one of you right behind the other. */
  inLineRad: 38 * DEG,
  /** Never lower than this, however far up you were looking: you'd see neither. */
  leastRad: 8 * DEG,
  /** The height it looks at: your chests, so that you both stand clear of the box. */
  pivotTiles: 0.8,
  /** Out at least this far, however near you had zoomed. */
  nearTiles: 6,
  /** A person's width, and how much of the view's height the two may take across (less than fit.ts's BETWEEN_SHARE). */
  personTiles: 1.1,
  acrossShare: 0.46,
  /** Under the view's middle, how much of its height is left over the box for the nearer one's feet. */
  feetShare: 0.26,
  mostFovRad: 78 * DEG,
} as const;

/** The two of you, from the camera's side: how far apart across the view and into it. */
export interface Pair { middle: Vec2; acrossTiles: number; deepTiles: number }

export function pairOf(me: Vec2, them: Vec2, yawRad: number): Pair {
  const back = orbitBack(yawRad, 0), dx = them.x - me.x, dz = them.z - me.z;
  return {
    middle: { x: (me.x + them.x) / 2, z: (me.z + them.z) / 2 },
    acrossTiles: Math.abs(dx * back.z - dz * back.x), deepTiles: Math.abs(dx * back.x + dz * back.z),
  };
}

/** The angle asked of the camera: yours, or further down the more you two stand in line. */
export function talkPitch(yoursRad: number, { acrossTiles, deepTiles }: Pair): number {
  const pitchRad = Math.max(yoursRad, TALK.leastRad);
  const inLine = clamp((deepTiles - acrossTiles) / Math.max(0.01, deepTiles), 0, 1);
  return Math.max(pitchRad, pitchRad + (TALK.inLineRad - pitchRad) * inLine);
}

/** The view that takes both in from where the camera could get to: `fovRad`, or wider. */
export function talkFov(fovRad: number, pair: Pair, distanceTiles: number, pitchRad: number, pivotTiles: number): number {
  const nearer = Math.max(1, distanceTiles - (pair.deepTiles / 2) * Math.cos(pitchRad));
  const across = (pair.acrossTiles + TALK.personTiles) / (2 * TALK.acrossShare * nearer);
  const feet = pivotTiles * Math.cos(pitchRad) + (pair.deepTiles / 2) * Math.sin(pitchRad);
  const down = feet / (2 * TALK.feetShare * nearer);
  return clamp(2 * Math.atan(Math.max(across, down)), fovRad, Math.max(fovRad, TALK.mostFovRad));
}

/** Eases into a talk and out of it again, with who it was with kept till it's back at you. */
export class TalkEase {
  private readonly on: Follow = { value: 0, speed: 0 };
  private them: Vec2 | null = null;

  /** How far in it is, 0 to 1, and with whom; null when there's nothing of it left. */
  step(them: Vec2 | null, me: Vec2, dt: number, fresh: boolean): { share: number; them: Vec2 } | null {
    if (them) this.them = them;
    if (fresh || !this.them || distXZ(this.them, me) > 6) Object.assign(this.on, { value: them ? 1 : 0, speed: 0 });
    else follow(this.on, them ? 1 : 0, TALK.easeTime, dt);
    const share = clamp(this.on.value, 0, 1);
    if (!them && share < 0.002) this.them = null;
    return this.them && { share, them: this.them };
  }
}
