/** Which way round someone is seen: the way they go, turned quickly through the ways between, and the camera's yaw. */
import { turnToward, wrapAngle, type Heading } from "@infinite-tower/shared";
import { SPRITE_VIEWS, type SpriteView } from "../../gfx/views.js";

/** Slower than this (tiles/s) counts as standing. */
export const MOVING_SPEED = 0.1;

/** Eight ways round: 0 facing us, 2 the screen's right, 4 away, 6 its left. */
const WAYS = 8;
const EIGHTH = (2 * Math.PI) / WAYS;
/** Turned this much past the halfway line before the picture changes: someone turning on the line never flickers. */
const HOLD_RAD = 0.09;
/** Radians a second: quick, but through the views between. */
const TURN_RATE = 14;

const WAY: Readonly<Record<Heading, number>> = { north: 0, east: Math.PI / 2, south: Math.PI, west: -Math.PI / 2 };
/** Standing, a new heading within its own quarter turn of the way they last went is no turn (a little over, for sums). */
const SAME_WAY_RAD = Math.PI / 4 + 0.05;

export interface Turning {
  /** The way they face on the map, turning (0 north, a quarter turn east). */
  wayRad: number;
  /** Turned to while they stand: kept until they walk or their heading changes. */
  standingRad: number;
  heading: Heading;
  /** The one of the eight ways shown. */
  seen: number | null;
}

export const newTurning = (heading: Heading): Turning =>
  ({ wayRad: WAY[heading], standingRad: WAY[heading], heading, seen: null });

export interface Going { vx: number; vz: number; heading: Heading }

/**
 * Walking, they face exactly the way they go. Standing, they keep it: a heading is only the nearest compass way (for a
 * monster only a side), so it turns them only when it changes to one they aren't already facing.
 */
export function turnTo(t: Turning, { vx, vz, heading }: Going, dt: number): void {
  if (Math.hypot(vx, vz) > MOVING_SPEED) t.standingRad = Math.atan2(vx, vz);
  else if (heading !== t.heading && Math.abs(wrapAngle(t.standingRad - WAY[heading])) > SAME_WAY_RAD) t.standingRad = WAY[heading];
  t.heading = heading;
  t.wayRad = turnToward(t.wayRad, t.standingRad, TURN_RATE * dt);
}

/**
 * The way they face on the screen: 0 toward us, a quarter turn the screen's right. `cameraRad`: the camera's yaw,
 * turned right from north.
 */
export const seenFrom = (wayRad: number, cameraRad: number): number => wrapAngle(Math.PI - (wayRad - cameraRad));

/** The one of the eight ways nearest `seenRad`, kept at `last` until it's clearly another. */
export function viewFor(seenRad: number, last: number | null): number {
  if (last !== null && Math.abs(wrapAngle(seenRad - last * EIGHTH)) < EIGHTH / 2 + HOLD_RAD) return last;
  return ((Math.round(seenRad / EIGHTH) % WAYS) + WAYS) % WAYS;
}

/** The drawing for one of the eight ways, and which side it's turned to: 1 the right, as drawn, -1 mirrored, 0 neither. */
export function drawingFor(seen: number): { view: SpriteView; side: 1 | -1 | 0 } {
  const half = WAYS / 2;
  return { view: SPRITE_VIEWS[seen <= half ? seen : WAYS - seen]!, side: seen % half === 0 ? 0 : seen < half ? 1 : -1 };
}
