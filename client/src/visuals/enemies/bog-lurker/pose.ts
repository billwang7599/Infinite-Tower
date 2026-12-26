import type { EnemyState, SlamDef } from "@infinite-tower/shared";

/** lean > 0: front down. */
export interface LurkerPose {
  /** Down into the bog (m). */
  sink: number;
  lean: number;
  roll: number;
  /** Forelimbs raised (rad) from hanging down. */
  arms: number;
  /** Each forelimb (its left, its right) flung out to its side (rad) and raised further (rad). */
  armOut: [number, number];
  armUp: [number, number];
  headPitch: number;
  /** Head turned to its right (+) or left (rad). */
  headYaw: number;
  jaw: number;
  /** Turned about its middle (rad); the sweep's whole circle is set, not eased. */
  spin: number;
  /** Shaking side to side (m). */
  tremble: number;
  /** The eyes' glow, 0..1. */
  glow: number;
}

const LOW_M = 0.45;
/** Of a stagger, how long one is a knock aside (a met sweep, n3-clash's MEET.recoilTime) rather than a real stagger. */
export const KNOCK_ASIDE_MAX_TIME = 0.45;

const ramp = (t: number, from: number, to: number) => Math.min(1, Math.max(0, (t - from) / (to - from)));
const ease = (k: number) => k * k * (3 - 2 * k);

/**
 * `state` is "dead" at 0 HP whatever the enemy's state says: its brain only notices on the step after the blow.
 * `duration`: the state's length (a knocked-aside sweep's stagger is short). `down`: its guard is broken, slumped
 * open for the one big blow.
 */
export function lurkerPose(state: EnemyState, t: number, slam?: SlamDef, surge = false, duration = 0, down = false): LurkerPose {
  const p: LurkerPose = {
    sink: LOW_M, lean: 0, roll: 0, arms: 0, armOut: [0, 0], armUp: [0, 0], headPitch: 0, headYaw: 0, jaw: 0, spin: 0,
    tremble: 0, glow: 0,
  };
  switch (state) {
    case "slamWindup": {
      if (surge && slam?.danger) {
        surgePose(p, t, slam.danger.windup, slam.lockAt);
        break;
      }
      // The slam's tell: it rears straight up out of the bog, both forelimbs high and square, head back.
      const windup = slam?.windup ?? 1, lockAt = slam?.lockAt ?? 0, k = ease(Math.min(1, t / (windup - lockAt)));
      Object.assign(p, {
        sink: LOW_M * (1 - k), lean: -0.45 * k, arms: 1.6 * k, headPitch: -0.3 * k, jaw: 0.5 * k, glow: k,
        tremble: t >= windup - lockAt ? 0 : 0.02 * k,
      });
      break;
    }
    case "slam":
      Object.assign(p, { sink: 0.1, lean: 0.35, arms: -0.3, headPitch: 0.25, jaw: 0.2, glow: 1 });
      break;
    case "slamRecover": {
      // Stuck after its slam: chest in the mud, forelimbs buried, heaving to pull them out: the opening.
      const free = ease(ramp(t, (slam?.recover ?? 1.5) - 0.4, slam?.recover ?? 1.5));
      Object.assign(p, {
        sink: 0.15 + 0.3 * free, lean: 0.25 * (1 - free), arms: -0.2 * (1 - free), headPitch: 0.3 * (1 - free),
        tremble: 0.008 * (1 - free), jaw: 0.25 * (1 - free) * (0.5 + 0.5 * Math.sin(t * 9)),
      });
      p.armUp = [Math.max(0, Math.sin(t * 5)) * 0.25 * (1 - free), Math.max(0, Math.sin(t * 5 + 2)) * 0.25 * (1 - free)];
      break;
    }
    case "sweepWindup": {
      // The sweep's tell: low and twisted away, its left forelimb cocked out wide and back. Nothing like the slam's
      // straight, square rise.
      const k = ease(Math.min(1, t / (slam?.sweep.windup ?? 1)));
      Object.assign(p, {
        sink: LOW_M * (1 - k * 0.7), spin: -0.7 * k, glow: k, jaw: 0.3 * k, tremble: 0.015 * k, lean: 0.12 * k,
        roll: 0.12 * k, headYaw: 0.6 * k,
      });
      p.armOut = [1.0 * k, 0];
      p.armUp = [0.5 * k, 0];
      break;
    }
    case "sweep": {
      const k = Math.min(1, t / (slam?.sweep.active ?? 1));
      Object.assign(p, { sink: 0.1, spin: -0.7 + (2 * Math.PI + 0.7) * k, glow: 1, lean: 0.12 * (1 - k), headYaw: 0.6 * (1 - k) });
      p.armOut = [1.2 - 0.6 * k, 0];
      p.armUp = [0.5, 0];
      break;
    }
    case "sweepRecover":
      Object.assign(p, { sink: 0.2, lean: 0.1, roll: -0.06 });
      p.armOut = [0.3, 0];
      break;
    case "stunned":
    case "staggered":
      if (down) downPose(p, t);
      else if (duration > 0 && duration <= KNOCK_ASIDE_MAX_TIME) knockedAsidePose(p, t, duration);
      else Object.assign(p, { sink: 0.2, lean: -0.15, roll: Math.sin(t * 9) * 0.12, headPitch: -0.3, jaw: 0.4 });
      break;
    case "dead": {
      const fall = ease(ramp(t, 0.1, 0.6));
      Object.assign(p, { sink: LOW_M + 0.3 * fall, roll: (Math.PI / 2) * fall, jaw: 0.4, headPitch: 0.2 * (1 - fall) });
      p.armOut = [0.4 * (1 - fall), 0.4 * (1 - fall)];
      break;
    }
  }
  return p;
}

/** Its sweep met by a cut: the sweeping forelimb thrown out and up, its torso twisted back the other way, head up. */
function knockedAsidePose(p: LurkerPose, t: number, duration: number): void {
  const snap = ramp(t, 0, 0.1) * (1 - ease(ramp(t, duration * 0.45, duration)));
  Object.assign(p, { sink: 0.2, spin: 0.45 * snap, lean: -0.2 * snap, headPitch: -0.45 * snap, headYaw: -0.4 * snap, jaw: 0.6 * snap, roll: -0.12 * snap });
  p.armOut = [1.3 * snap, 0.2 * snap];
  p.armUp = [1.1 * snap, 0];
}

/** Worn out, down for the one big blow: slumped forward into the bog, forelimbs limp, head down; then it heaves up. */
function downPose(p: LurkerPose, t: number): void {
  const k = ease(ramp(t, 0, 0.25));
  Object.assign(p, { sink: LOW_M + 0.12 * k, lean: 0.3 * k, arms: -0.45 * k, headPitch: 0.5 * k, jaw: 0.35 * k, roll: 0.1 * k });
  p.armOut = [0.5 * k, 0.5 * k];
}

/** Of the surge's wind-up, under the bog before it bursts up. */
const UNDER_SHARE = 0.4;
const UNDER_M = 0.4;

/**
 * Its danger slam (the surge): it sinks right under the bog, eyes dark, then bursts up taller than any plain slam,
 * forelimbs flung high and jaw wide, and stills as it locks on. Nothing like the plain slam's steady rise.
 */
function surgePose(p: LurkerPose, t: number, windup: number, lockAt: number): void {
  const s = Math.min(1, t / windup);
  if (s < UNDER_SHARE) {
    const k = s / UNDER_SHARE;
    Object.assign(p, { sink: LOW_M + UNDER_M * Math.sin(k * Math.PI / 2), tremble: 0.03 * k, glow: 0 });
    return;
  }
  const k = Math.min(1, (s - UNDER_SHARE) / (1 - UNDER_SHARE) * 2.5);
  Object.assign(p, {
    sink: LOW_M + UNDER_M - (LOW_M + UNDER_M + 0.15) * k, lean: -0.6 * k, arms: 2.3 * k, headPitch: -0.55 * k,
    jaw: 0.8 * k, glow: k, tremble: t >= windup - lockAt ? 0 : 0.03 * k,
  });
  p.armOut = [0.35 * k, 0.35 * k];
}
