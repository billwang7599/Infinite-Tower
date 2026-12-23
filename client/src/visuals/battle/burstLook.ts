import { clamp, FIXED_DT, smoothstep, type SwingData } from "@infinite-tower/shared";

/**
 * How a burst swing looks (fight/weapons/burst.ts), for any body: a dash strike lunges low into its blow; a running
 * strike gathers, leaps from `leap.fromTime` and comes down with the blade. `lean` (rad) is forward along the carry,
 * `crouch` a crouch's thigh angle, `leapM` how high the feet are off the ground.
 */
export interface BurstLook { lean: number; crouch: number; leapM: number }

export const BURST_LOOK = {
  dash: { lean: 0.38, crouch: 0.42 },
  /** Low and leaning back a little as it gathers; up off the ground from `fromTime` till the blade goes live. */
  leap: { fromTime: 0.2, heightM: 0.5, gatherCrouch: 0.45, gatherLean: -0.1, airCrouch: 0.55, strikeLean: 0.45 },
  /** Over this share of the live and recovery after the blow, the body comes back up. */
  settleShare: 0.6,
} as const;

const NONE: BurstLook = { lean: 0, crouch: 0, leapM: 0 };

/** At `step` (fractional, drawn) of a swing; nothing for a swing that isn't burst. */
export function burstLook(swing: SwingData, step: number): BurstLook {
  const burst = swing.burst;
  if (!burst) return NONE;
  const { liveAt, endAt } = swing;
  const settle = step < liveAt ? 1
    : 1 - smoothstep(0, 1, (step - liveAt) / Math.max(1, (endAt - liveAt) * BURST_LOOK.settleShare));
  if (burst.kind === "dash") {
    const k = smoothstep(0, 1, Math.min(1, step / 3)) * settle;
    return { lean: BURST_LOOK.dash.lean * k, crouch: BURST_LOOK.dash.crouch * k, leapM: 0 };
  }
  const L = BURST_LOOK.leap, t = step * FIXED_DT, liveTime = liveAt * FIXED_DT;
  if (step >= liveAt) return { lean: L.strikeLean * settle, crouch: L.gatherCrouch * settle, leapM: 0 };
  if (t < L.fromTime) {
    const k = smoothstep(0, 1, t / L.fromTime);
    return { lean: L.gatherLean * k, crouch: L.gatherCrouch * k, leapM: 0 };
  }
  const u = clamp((t - L.fromTime) / Math.max(FIXED_DT, liveTime - L.fromTime), 0, 1);
  return {
    lean: L.gatherLean + (L.strikeLean - L.gatherLean) * smoothstep(0.3, 1, u),
    crouch: L.gatherCrouch + (L.airCrouch - L.gatherCrouch) * Math.sin(Math.PI * u),
    leapM: L.heightM * Math.sin(Math.PI * u),
  };
}
