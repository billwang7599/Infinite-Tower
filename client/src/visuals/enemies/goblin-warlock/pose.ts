import type { EnemyState, Vec3 } from "@infinite-tower/shared";

const OFF_HAND: Vec3 = { x: -0.2, y: 0.48, z: 0.1 };
const CHANT_HAND: Vec3 = { x: -0.16, y: 0.74, z: 0.3 };
/** Gripping the staff's shaft ahead of the other hand, for the poke. */
const SHAFT_HAND: Vec3 = { x: -0.12, y: 0.66, z: 0.3 };

const ramp = (t: number, from: number, to: number) => Math.min(1, Math.max(0, (t - from) / (to - from)));
const ease = (k: number) => k * k * (3 - 2 * k);

// Own frame, +z ahead.
export interface GoblinPose {
  /** The staff's tilt forward from upright (rad): π/2 is level, pointing ahead. */
  staffPitch: number;
  handY: number;
  handZ: number;
  offHand: Vec3;
  lean: number;
  roll: number;
  rollRate: number;
  yOff: number;
  stars: boolean;
  glow: number;
  /** Head bowed (+) or thrown back (rad). */
  headPitch: number;
}

export function goblinPose(state: EnemyState, t: number, wordsSaid: number): GoblinPose {
  const p: GoblinPose = {
    staffPitch: 0.25, handY: 0.62, handZ: 0.22, offHand: OFF_HAND, lean: 0, roll: 0, rollRate: state === "dead" ? 14 : 12, yOff: 0,
    stars: state === "stunned" || state === "staggered", glow: 0.15, headPitch: 0,
  };
  switch (state) {
    case "skillChant":
      Object.assign(p, {
        staffPitch: -0.1, handY: 0.82, offHand: CHANT_HAND, glow: Math.min(1, 0.35 + 0.2 * wordsSaid),
      });
      p.roll = Math.sin(t * 3) * 0.06;
      break;
    case "skillCast":
      Object.assign(p, { staffPitch: 1.1, handZ: 0.4, lean: 0.12, glow: 1 });
      break;
    case "lungeWindup": {
      // The poke's tell: it hunches down and back, staff levelled at you in both hands, drawn back like a spear,
      // head bowed in a glare. Nothing like the chant's staff held high.
      const k = ease(ramp(t, 0, 0.25));
      Object.assign(p, {
        staffPitch: 0.25 + 1.3 * k, handZ: 0.22 - 0.2 * k, handY: 0.62 + 0.04 * k, lean: -0.2 * k, yOff: -0.07 * k,
        headPitch: 0.25 * k,
      });
      p.offHand = mix(OFF_HAND, SHAFT_HAND, k);
      break;
    }
    case "lunge":
      Object.assign(p, { staffPitch: Math.PI / 2, handZ: 0.5, lean: 0.2, yOff: -0.04, headPitch: 0.1 });
      p.offHand = SHAFT_HAND;
      break;
    case "lungeRecover": {
      // Overreached: the staff's tip drops to the ground and it stumbles back upright: hit it now.
      const k = ease(ramp(t, 0.15, 0.5));
      Object.assign(p, { staffPitch: 2.0 - 1.1 * k, handZ: 0.35 - 0.05 * k, lean: 0.18 * (1 - k), headPitch: 0.15 * (1 - k) });
      p.offHand = mix(SHAFT_HAND, OFF_HAND, k);
      break;
    }
    case "stunned":
    case "staggered":
      p.staffPitch = 0.7;
      p.lean = -0.3;
      p.roll = Math.sin(t * (state === "staggered" ? 14 : 6)) * 0.18;
      break;
    case "dead": {
      const fall = ease(ramp(t, 0.08, 0.45));
      Object.assign(p, { staffPitch: 0.25 + 1.05 * fall, roll: (Math.PI / 2) * fall, yOff: 0.2 * fall, glow: 0, lean: -0.15 * (1 - fall) });
      break;
    }
      break;
  }
  return p;
}

const mix = (a: Vec3, b: Vec3, k: number): Vec3 =>
  ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k });
