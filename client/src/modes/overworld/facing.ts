/**
 * Ways in the overworld: on the map (a Heading: +z is north, +x east) and on the screen (a Facing), which the
 * camera's turns right from north (in quarter turns, any part of one) tie together; and how the camera tilts and zooms.
 */
import { clamp, distXZ, OVERWORLD_CAMERA_ANGLES, type Heading, type Pad, type Vec2 } from "@infinite-tower/shared";

export type Facing = "up" | "right" | "down" | "left";

const HEADINGS: readonly Heading[] = ["north", "east", "south", "west"];
const FACINGS: readonly Facing[] = ["up", "right", "down", "left"];

/** The server sends actors' facing as a side, 1 (east) or -1 (west): boars are only ever drawn side-on. */
export const headingFromSide = (side: 1 | -1): Heading => (side === 1 ? "east" : "west");

const quarter = (turns: number) =>
  ((turns % OVERWORLD_CAMERA_ANGLES) + OVERWORLD_CAMERA_ANGLES) % OVERWORLD_CAMERA_ANGLES;

// A whole quarter turn's cos and sin come out as exactly 0, so the keys' moves stay exact.
const exact = (v: number) => (Math.abs(v) < 1e-12 ? 0 : v);

/** The walk keys (x right, z forward: away from the camera) as a move on the map. `+ 0` keeps -0 off the wire. */
export function mapMove(keys: { x: number; z: number }, turns: number): { x: number; z: number } {
  const rad = (turns * 2 * Math.PI) / OVERWORLD_CAMERA_ANGLES, cos = exact(Math.cos(rad)), sin = exact(Math.sin(rad));
  return { x: keys.x * cos + keys.z * sin + 0, z: keys.z * cos - keys.x * sin + 0 };
}

// Counted on past a full turn, so the compass slides the short way round.
export function unwrapTurns(previous: number, turns: number): number {
  const ahead = quarter(turns - previous);
  return previous + (ahead > OVERWORLD_CAMERA_ANGLES / 2 ? ahead - OVERWORLD_CAMERA_ANGLES : ahead);
}

export const facingOnScreen = (heading: Heading, turns: number): Facing =>
  FACINGS[quarter(HEADINGS.indexOf(heading) - Math.round(turns))]!;

/** -1 to mirror a picture drawn facing right (the side views), 1 for every other way. */
export const mirrorFor = (facing: Facing): 1 | -1 => (facing === "left" ? -1 : 1);

/** The pad they've just woken on, if they have: they stand on its very middle only then. */
export const padUnder = (pads: readonly Pad[], at: Vec2): Pad | null => pads.find((p) => distXZ(p, at) < 0.01) ?? null;

const DEG = Math.PI / 180;

/**
 * The view's angle over the ground, looking at you: straight down is 90°, 0 level, below 0 up at the sky. It starts
 * low enough for the horizon and some sky, and high enough to see the ground you walk to. How the camera sits for each
 * angle and distance is lens.ts's.
 */
export const CAMERA_PITCH = { startRad: 16 * DEG, minRad: -75 * DEG, maxRad: 85 * DEG } as const;

/** From the point it turns round over the walker. */
export const CAMERA_DISTANCE = { minTiles: 3, startTiles: 10, maxTiles: 21 } as const;

export const tiltOverworld = (pitchRad: number, byRad: number): number =>
  clamp(pitchRad + byRad, CAMERA_PITCH.minRad, CAMERA_PITCH.maxRad);
