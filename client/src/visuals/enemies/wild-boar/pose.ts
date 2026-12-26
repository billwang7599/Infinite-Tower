import type { ChargeDef, EnemyState, LungeDef } from "@infinite-tower/shared";

/** Where the boar's parts head (the model eases toward them). headPitch > 0: nose down; lean > 0: front down. */
export interface BoarPose {
  headPitch: number;
  lean: number;
  roll: number;
  /** How quickly the roll eases (1/s). */
  rollRate: number;
  /** Shaking side to side (m). */
  tremble: number;
  yOff: number;
  zOff: number;
  /** The eyes' glow, 0..1. */
  glow: number;
  /** Legs held at an angle (rad) instead of walking: front-left, front-right, back-left, back-right. */
  legs: [number | null, number | null, number | null, number | null];
  stars: boolean;
}

/** `state` is "dead" at 0 HP whatever the enemy's state says: its brain only notices on the step after the blow. */
/**
 * `down`: its guard broken (a rally's or a met attack's wear): knocked off its feet for the one big blow, not a plain
 * stagger.
 */
export function boarPose(
  state: EnemyState, t: number, lunge?: LungeDef, charge?: ChargeDef, gore = false, down = false, bristled = false,
): BoarPose {
  const p: BoarPose = {
    headPitch: 0, lean: 0, roll: 0, rollRate: 12, tremble: 0, yOff: 0, zOff: 0, glow: 0,
    legs: [null, null, null, null], stars: state === "stunned",
  };
  if (bristled && (state === "approach" || state === "lungeRecover")) {
    bristlePose(p, t);
    return p;
  }
  switch (state) {
    case "lungeWindup": {
      const k = lunge ? Math.min(1, t / lunge.windup) : 1;
      Object.assign(p, { headPitch: 0.5 * k, zOff: -0.3 * k, lean: -0.1 * k, tremble: 0.015 * k });
      // Bristled, its head still tosses as it drops, and it shakes harder: no plain lunge.
      if (bristled) Object.assign(p, { roll: tossOf(t), rollRate: 20, tremble: 0.03 });
      break;
    }
    case "lunge":
      Object.assign(p, { headPitch: -0.7, zOff: 0.25, lean: 0.1 });
      break;
    case "lungeRecover":
      p.headPitch = lunge ? -0.2 * (1 - t / lunge.recover) : 0;
      break;
    case "chargeWindup": {
      if (gore && charge?.danger) {
        gorePose(p, t, charge.danger.windup);
        break;
      }
      const k = charge ? Math.min(1, t / charge.windup) : 1;
      Object.assign(p, { headPitch: 0.4, lean: 0.12, tremble: 0.035 * k, glow: k });
      // Paw the ground with the front right hoof.
      p.legs[1] = -0.35 + Math.sin(t * 14) * 0.55;
      break;
    }
    case "charge":
      Object.assign(p, { headPitch: 0.35, lean: 0.15, glow: 1 });
      break;
    case "chargeRecover":
      Object.assign(p, { headPitch: 0.1, lean: charge ? -0.1 * (1 - t / charge.recover) : 0 });
      break;
    case "stunned":
      Object.assign(p, { headPitch: 0.55, roll: Math.sin(t * 5) * 0.12 });
      break;
    case "staggered":
      if (down) {
        // Knocked onto its side, legs kicking, head down in the dirt, dazed: open for the one big blow.
        Object.assign(p, { roll: 1.15, rollRate: 9, yOff: 0.28, headPitch: 0.45, stars: true });
        p.legs = [0.6 + Math.sin(t * 11) * 0.3, 0.5, 0.6, 0.5 + Math.sin(t * 11 + 1) * 0.3];
      } else Object.assign(p, { headPitch: -0.6, lean: -0.2, zOff: -0.2, roll: 0.16 + Math.sin(t * 14) * 0.06 });
      break;
    case "dead":
      Object.assign(p, { roll: Math.PI / 2, yOff: 0.45, headPitch: 0.3, rollRate: 6, legs: [0.3, 0.3, 0.3, 0.3] });
      break;
  }
  return p;
}

/** Of the gore's wind-up, rearing up before it drops: to be read at a glance, never mistaken for the pawing rush. */
const REAR_SHARE = 0.55;

/**
 * Its danger rush (the gore): it rears up on its hind legs tossing its head, front legs up, then crashes down low
 * on both front hooves, head down and still, as it locks on. Nothing like the plain rush's pawing hoof.
 */
function gorePose(p: BoarPose, t: number, windup: number): void {
  const s = Math.min(1, t / windup), rear = Math.min(1, t / (windup * REAR_SHARE));
  if (s < REAR_SHARE) {
    const up = Math.sin(rear * Math.PI);
    Object.assign(p, {
      lean: -0.55 * up, headPitch: -0.6 * up, yOff: 0.18 * up, roll: Math.sin(t * 9) * 0.1 * up, rollRate: 18,
      glow: s / REAR_SHARE,
    });
    p.legs[0] = p.legs[1] = -0.9 * up;
  } else {
    const k = Math.min(1, (s - REAR_SHARE) / (1 - REAR_SHARE));
    Object.assign(p, { lean: 0.22, headPitch: 0.75, zOff: -0.15 * k, tremble: 0.05, glow: 1 });
    p.legs[0] = p.legs[1] = 0.35;
  }
}

/** How far (rad) and how fast (rad/s) a bristled boar tosses its head side to side. */
const TOSS = { rad: 0.14, rate: 11 };
const tossOf = (t: number): number => Math.sin(t * TOSS.rate) * TOSS.rad;

/**
 * Bristled against a string of swings (shared behaviors/wary.ts): it plants its feet wide, throws its head up to bare
 * its tusks and tosses it side to side, shaking, snorting (audio/danger.ts). Not the rush's pawing hoof and glow, nor
 * the gore's rearing: head up and feet planted, tusks to the blade.
 */
function bristlePose(p: BoarPose, t: number): void {
  Object.assign(p, { headPitch: -0.45, lean: -0.08, roll: tossOf(t), rollRate: 20, tremble: 0.02, zOff: -0.1 });
  p.legs = [-0.25, -0.25, 0.2, 0.2];
}
