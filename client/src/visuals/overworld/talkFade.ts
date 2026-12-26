/**
 * While you talk to someone your own figure hides from the camera, it fades to mostly see-through, so they can be read,
 * and comes back once you're done. Only the drawing on your own screen: nobody moves (talkView.ts frames the two).
 */
import type { UniversalCamera } from "@babylonjs/core/Cameras/universalCamera.js";
import type { Matrix } from "@babylonjs/core/Maths/math.vector.js";
import type { Vec2 } from "@infinite-tower/shared";

export const TALK_FADE = {
  /** How much of your figure is left, and of its small shadows, which mostly fall on the ground before the other one. */
  shown: 0.3,
  shadowShown: 0.6,
  /** From whole to faded, and back. */
  time: 0.3,
  /** It fades once this share of theirs is behind it, and comes back once less than the other is. */
  fromShare: 0.12,
  tillShare: 0.06,
  /** A figure's share of its picture, across and up. */
  wide: 0.56,
  high: 0.92,
} as const;

/** Where someone is on screen, and how far into it. */
export interface Seen { left: number; right: number; bottom: number; top: number; deep: number }

/** The share of `them` that `me` is drawn over; none if I'm the further one. */
export function hiddenShare(me: Seen, them: Seen): number {
  if (me.deep >= them.deep || me.deep <= 0) return 0;
  const across = Math.min(me.right, them.right) - Math.max(me.left, them.left);
  const up = Math.min(me.top, them.top) - Math.max(me.bottom, them.bottom);
  if (across <= 0 || up <= 0) return 0;
  return (across * up) / ((them.right - them.left) * (them.top - them.bottom));
}

/** A figure standing at `at`, leaning back as people do (scene.ts leanFor), by the camera's view. */
export function seenAt(view: Matrix, at: Vec2, sizeTiles: number, yawRad: number, leanRad: number): Seen {
  const m = view.m, high = sizeTiles * TALK_FADE.high, back = high * Math.sin(leanRad), y = high * Math.cos(leanRad);
  const x = at.x + back * Math.sin(yawRad), z = at.z + back * Math.cos(yawRad);
  const deep = at.x * m[2]! + at.z * m[10]! + m[14]!, topDeep = x * m[2]! + y * m[6]! + z * m[10]! + m[14]!;
  const middle = (at.x * m[0]! + at.z * m[8]! + m[12]!) / deep, half = (sizeTiles * TALK_FADE.wide) / 2 / deep;
  return {
    left: middle - half, right: middle + half, deep,
    bottom: (at.x * m[1]! + at.z * m[9]! + m[13]!) / deep, top: (x * m[1]! + y * m[5]! + z * m[9]! + m[13]!) / topDeep,
  };
}

/** Whether you're faded, and how far along: 0 whole, 1 faded. */
export class TalkFade {
  private hiding = false;
  private along = 0;

  /** `hidden`: how much of the one you're talking to is behind you; null when you aren't. */
  step(hidden: number | null, dt: number): number {
    this.hiding = hidden !== null && hidden > (this.hiding ? TALK_FADE.tillShare : TALK_FADE.fromShare);
    const by = dt / TALK_FADE.time;
    this.along = this.hiding ? Math.min(1, this.along + by) : Math.max(0, this.along - by);
    return this.along * this.along * (3 - 2 * this.along);
  }

  /** A frame of it for the player at `me`. */
  frame(
    { camera, yawRad, leanRad }: { camera: UniversalCamera; yawRad: number; leanRad: number },
    me: Vec2, them: Vec2 | null, sizeTiles: number, dt: number,
  ): number {
    if (!them) return this.step(null, dt);
    const view = camera.getViewMatrix(), seen = (at: Vec2) => seenAt(view, at, sizeTiles, yawRad, leanRad);
    return this.step(hiddenShare(seen(me), seen(them)), dt);
  }
}

/** What's left at `faded` (0 to 1) of what goes down to `least`: exactly 1 when whole. */
export const leftOf = (faded: number, least: number): number => 1 - (1 - least) * faded;
