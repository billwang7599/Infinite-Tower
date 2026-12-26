/**
 * Which air life each place has, and how much of it by the hour: sparse, following the place's mood.
 */
import { clamp, smoothstep, type Theme } from "@infinite-tower/shared";
import { loomsendAir } from "../../regions/loomsend/nature.js";
import { mereAir } from "../../regions/mere/nature.js";
import { moorAir } from "../../regions/moor/nature.js";
import { orchardAir } from "../../regions/orchard/nature.js";

export const AIR_KINDS = ["fireflies", "pollen", "leaves", "dust", "mist"] as const;
export type AirKind = (typeof AIR_KINDS)[number];

export type AirMix = Record<AirKind, number>;

/** Fills in a place's own share of each kind: `day` and `dark` are 0-1. */
export type AirByHour = (mix: AirMix, hour: { day: number; dark: number }) => void;

const LANDS_AIR = { orchard: orchardAir, mere: mereAir, moor: moorAir, loomsend: loomsendAir };

const none = (): AirMix => ({ fireflies: 0, pollen: 0, leaves: 0, dust: 0, mist: 0 });

/** 0..1 for each kind: the share of its motes shown. `night`: 0 by day to 1 at full night. */
export function airAt(theme: Theme, night: number): AirMix {
  const n = clamp(night, 0, 1), dark = smoothstep(0.15, 0.7, n), day = 1 - smoothstep(0.1, 0.5, n);
  const mix = none();
  switch (theme) {
    case "grass-field":
      mix.fireflies = 0.6 * dark;
      mix.pollen = 0.8 * day;
      mix.leaves = 0.25;
      break;
    case "mistwood":
      // Its wisps are there all day; the fireflies come out early, it's dim under the trees.
      mix.fireflies = smoothstep(0.02, 0.45, n);
      mix.leaves = 0.55;
      mix.mist = 0.75 + 0.25 * dark;
      break;
    case "quarry":
      mix.dust = 0.7 * (0.35 + 0.65 * day);
      break;
    case "kingdom":
      // A city: a few leaves off the planters by day, nothing glowing.
      mix.leaves = 0.15 * day;
      break;
    default:
      LANDS_AIR[theme](mix, { day, dark });
  }
  return mix;
}

/** Two places' mixes blended where one gives way to the next. */
export function blendAir(a: AirMix, b: AirMix, share: number, out: AirMix = none()): AirMix {
  for (const k of AIR_KINDS) out[k] = a[k] + (b[k] - a[k]) * share;
  return out;
}
