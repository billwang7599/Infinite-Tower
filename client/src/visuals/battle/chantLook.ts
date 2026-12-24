import type { Vec3 } from "@infinite-tower/shared";

/** Where the chant's light gathers, up from the body's centre (m): the chest. */
const GATHER_UP_M = 0.25;

/**
 * Your own chant seen with the eye in your head (backed to the wall, aiming): light gathered at the chest (and the
 * wisps rising round you) would pass right by the lens and wash over the view. Instead it gathers in a small cloud
 * this far ahead of the eye and below it (m), where the hands would be, and never nearer the eye than `clearM`.
 */
export const CHANT_NEAR = { aheadM: 0.5, downM: 0.42, spreadM: 0.12, clearM: 0.4 } as const;

export interface ChantSpots {
  /** Where its motes of light gather. */
  gatherTo: Vec3;
  /** Gathered in a small cloud (at the hands) instead of homing in from all round. */
  gatherNear: boolean;
  /** Whether the wisps rise round the body. */
  wisps: boolean;
}

/** `near`: the eye and the flat way it looks, when this is your own chant seen with the eye in your head; else null. */
export function chantSpots(body: Vec3, near: { eye: Vec3; ahead: { x: number; z: number } } | null): ChantSpots {
  if (!near) return { gatherTo: { x: body.x, y: body.y + GATHER_UP_M, z: body.z }, gatherNear: false, wisps: true };
  const { eye, ahead } = near, l = Math.hypot(ahead.x, ahead.z) || 1;
  return {
    gatherTo: {
      x: eye.x + (ahead.x / l) * CHANT_NEAR.aheadM,
      y: eye.y - CHANT_NEAR.downM,
      z: eye.z + (ahead.z / l) * CHANT_NEAR.aheadM,
    },
    gatherNear: true,
    wisps: false,
  };
}
