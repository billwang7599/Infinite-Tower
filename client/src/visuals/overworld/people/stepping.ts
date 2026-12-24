/** Which drawing of a person shows: the way round they're seen, the gait they go at, and the step they're on. */
import { wrapAngle } from "@infinite-tower/shared";
import { VIEWS } from "../../../gfx/people/sheet.js";
import { GAITS, strideOf, type Build, type Gait } from "../../../gfx/people/pose.js";

/** At this many pixels to a tile, a person stands as tall as the old sprites did, their name clear of their hair. */
export const PX_PER_TILE = 58;

/** Slower than this (tiles/s) is standing. */
const STAND_BELOW = 0.1;
/** Walking gives way to running a little above where running gives way to walking, so nobody flits between them. */
const RUN = { above: 2.1, below: 1.8 };

const EIGHTH = (2 * Math.PI) / VIEWS;
/** Turned this much past the halfway line before the picture changes: a head turning on the line never flickers. */
const HOLD_RAD = 0.09;

/** How fast someone turns round, in radians a second: through the views between, quickly. */
export const TURN_RATE = 14;

/**
 * The way they face on the screen: 0 toward us, a quarter turn the screen's right. `wayRad` is their way on the map
 * (0 north, a quarter turn east) and `cameraRad` the camera's (its yaw, turned right from north).
 */
export const seenFrom = (wayRad: number, cameraRad: number): number => wrapAngle(Math.PI - (wayRad - cameraRad));

/** The view nearest `seenRad`, kept at `last` until it's clearly another. */
export function viewFor(seenRad: number, last: number | null): number {
  if (last !== null && Math.abs(wrapAngle(seenRad - last * EIGHTH)) < EIGHTH / 2 + HOLD_RAD) return last;
  return ((Math.round(seenRad / EIGHTH) % VIEWS) + VIEWS) % VIEWS;
}

export function gaitFor(speed: number, last: Gait, gaits: readonly Gait[]): Gait {
  if (speed < STAND_BELOW || !gaits.includes("walk")) return "stand";
  return speed > (last === "run" ? RUN.below : RUN.above) ? "run" : "walk";
}

/** The share of a round of steps that so much ground takes, so a planted foot stays put. */
export const stepShare = (tiles: number, gait: Gait, build: Build): number =>
  gait === "stand" ? 0 : (tiles * PX_PER_TILE) / strideOf(gait, build);

export const frameAt = (gait: Gait, phase: number): number =>
  Math.floor((((phase % 1) + 1) % 1) * GAITS[gait].frames);

const BREATH_TIME = 2.6, BREATH_IN_SHARE = 0.42, BLINK_EVERY_TIME = 3.7, BLINK_TIME = 0.13;

/** Standing: breath out, breath in, and now and then a blink, each person in their own time. */
export function standFrame(time: number, seed: number): number {
  const own = time + seed * 1.618;
  if (own % BLINK_EVERY_TIME < BLINK_TIME) return 2;
  return (own / BREATH_TIME) % 1 < BREATH_IN_SHARE ? 1 : 0;
}
