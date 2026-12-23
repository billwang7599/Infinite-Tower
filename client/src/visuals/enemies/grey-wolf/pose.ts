import type { EnemyState, PounceDef } from "@infinite-tower/shared";

/** Where the wolf's parts head (the model eases toward them). headPitch > 0: nose down; lean > 0: front down. */
export interface WolfPose {
  headPitch: number;
  /** Head turned to its right (+) or left (rad). */
  headYaw: number;
  /** The head lowered from its neck (m): a stalking, coiled or beaten wolf carries it low. */
  headDrop: number;
  /** How far its jaw hangs open (rad). */
  jaw: number;
  /** Down toward the ground (m). */
  crouch: number;
  /** Up off the ground (m), not eased: a leap's arc. */
  lift: number;
  lean: number;
  roll: number;
  rollRate: number;
  /** Shaking side to side (m). */
  tremble: number;
  zOff: number;
  /** Raised (rad) from hanging down. */
  tail: number;
  /** The eyes' glow, 0..1. */
  glow: number;
  /** Legs held at an angle (rad) instead of walking: front-left, front-right, back-left, back-right. */
  legs: [number | null, number | null, number | null, number | null];
  /** Front and back legs splayed out to the sides (rad): wide and low, from the front. */
  splay: [number, number];
  /** The hackles along its back raised (0 flat, 1 bristling). */
  hackles: number;
  /** Ears pinned back (rad). */
  earsBack: number;
  /** The body stretched long (1 as built). */
  stretch: number;
}

const arc = (t: number, of: number) => Math.sin(Math.PI * Math.min(1, Math.max(0, t / of)));
const ramp = (t: number, from: number, to: number) => Math.min(1, Math.max(0, (t - from) / (to - from)));
const ease = (k: number) => k * k * (3 - 2 * k);

/** Of a stagger, how long one is a knock aside (a met attack, n3-clash's MEET.recoilTime) rather than a real stagger. */
export const KNOCK_ASIDE_MAX_TIME = 0.45;

/**
 * `state` is "dead" at 0 HP whatever the enemy's state says: its brain only notices on the step after the blow.
 * `duration`: the state's length (a recovery after a miss is longer than after a bite). `down`: its guard is broken,
 * lying open for the one big blow.
 */
export function wolfPose(state: EnemyState, t: number, pounce?: PounceDef, duration = 0, down = false): WolfPose {
  const p: WolfPose = {
    headPitch: 0, headYaw: 0, headDrop: 0, jaw: 0, crouch: 0, lift: 0, lean: 0, roll: 0, rollRate: 12, tremble: 0,
    zOff: 0, tail: 0.6, glow: 0, legs: [null, null, null, null], splay: [0, 0], hackles: 0, earsBack: 0, stretch: 1,
  };
  switch (state) {
    case "pounceWindup":
      coilPose(p, t, pounce?.windup ?? 1, pounce?.lockAt ?? 0);
      break;
    case "pounce": {
      const k = pounce ? Math.min(1, t / pounce.active) : 1;
      Object.assign(p, {
        headPitch: -0.3 + 0.35 * k, jaw: 0.85 - 0.7 * ramp(k, 0.55, 0.95), lift: 0.6 * arc(t, pounce?.active ?? 1),
        lean: -0.2 + 0.4 * k, zOff: 0.25, tail: 1.2, glow: 1, stretch: 1.14 - 0.1 * k, earsBack: 0.6, hackles: 0.6,
      });
      // Forelegs reach for you, hind legs trail, then the forelegs come down to land.
      p.legs = [-1.1 + 0.7 * k, -1.1 + 0.7 * k, 1.1, 1.1];
      break;
    }
    case "pounceRecover":
      landPose(p, t, duration > (pounce?.recover ?? 0.45) + 0.05 ? duration : 0);
      break;
    case "pounceHop":
      Object.assign(p, { lift: 0.3 * arc(t, pounce?.hopTime ?? 1), lean: -0.12, tail: 0.8, headDrop: 0.06, earsBack: 0.3 });
      p.legs = [0.6, 0.6, -0.4, -0.4];
      break;
    case "stunned":
    case "staggered":
      if (down) downPose(p, t);
      else if (duration > 0 && duration <= KNOCK_ASIDE_MAX_TIME) knockedAsidePose(p, t, duration);
      else reelPose(p, t);
      break;
    case "dead":
      deadPose(p, t);
      break;
  }
  return p;
}

/** Of the wind-up before the lock, the share it spends gathering itself; the rest it rocks back. */
const GATHER_SHARE = 0.7;

/**
 * The pounce's tell: it drops flat and wide (forelegs splayed, chest near the ground, head low and level between
 * its shoulders, hackles up, ears pinned), rocks back onto its haunches, and holds dead still as it locks on. From
 * the front its outline goes from tall and narrow to low and wide: the one shape it makes only before it leaps.
 */
function coilPose(p: WolfPose, t: number, windup: number, lockAt: number): void {
  const lockFrom = windup - lockAt, k = ease(ramp(t, 0, lockFrom * GATHER_SHARE)), locked = t >= lockFrom;
  const rock = ease(ramp(t, lockFrom * GATHER_SHARE, lockFrom));
  Object.assign(p, {
    crouch: 0.22 * k, lean: 0.12 * k - 0.08 * rock, headPitch: -0.1 * k, headDrop: 0.2 * k, jaw: 0.35 * k,
    zOff: -0.12 * k - 0.16 * rock, tail: 0.6 + 0.6 * k, glow: k, hackles: k, earsBack: 0.9 * k,
    tremble: locked ? 0 : 0.008 * k,
  });
  p.splay = [0.42 * k, 0.18 * k];
  // Forefeet reach out ahead, hind feet gather under it as it rocks back.
  p.legs = [-0.3 * k, -0.3 * k, -0.1 * k - 0.15 * rock, -0.1 * k - 0.15 * rock];
}

const LAND_TIME = 0.14;

/**
 * Landed: it hits the ground hard (forelegs buckling, chest down), then rights itself. After a bite it shakes off
 * and is ready; after a miss (`missTime` > 0) it skids, stumbles and stands there head down, flank open, panting:
 * the opening, held as long as the miss lasts.
 */
function landPose(p: WolfPose, t: number, missTime: number): void {
  const squash = 1 - ease(ramp(t, LAND_TIME * 0.4, LAND_TIME * 2.2));
  Object.assign(p, { crouch: 0.2 * squash, lean: 0.2 * squash, headPitch: 0.3, headDrop: 0.12 * squash, tail: 0.4 });
  p.splay = [0.3 * squash, 0];
  p.legs = [0.25 * squash, 0.25 * squash, null, null];
  if (missTime <= 0) {
    p.headYaw = Math.sin(ramp(t, LAND_TIME, LAND_TIME + 0.3) * Math.PI * 2) * 0.35;
    return;
  }
  // The miss: a stumble to one side, then head low and panting until it gathers itself at the end.
  const open = ramp(t, LAND_TIME, LAND_TIME + 0.15) * (1 - ease(ramp(t, missTime - 0.25, missTime)));
  Object.assign(p, {
    roll: 0.14 * open, headPitch: 0.3 + 0.25 * open, headDrop: 0.12 * squash + 0.12 * open,
    jaw: open * (0.3 + 0.15 * Math.sin(t * 22)), headYaw: -0.3 * open, tail: 0.4 - 0.35 * open,
    crouch: 0.2 * squash + 0.06 * open,
  });
  p.splay = [0.3 * squash + 0.2 * open, 0.1 * open];
}

/** Its attack met by a cut: head snapped up and aside, jaws gaping, forelegs splayed as it lands short. */
function knockedAsidePose(p: WolfPose, t: number, duration: number): void {
  const snap = ramp(t, 0, 0.1) * (1 - ease(ramp(t, duration * 0.5, duration)));
  Object.assign(p, {
    headPitch: -0.7 * snap, headYaw: 0.7 * snap, jaw: 0.8 * snap, lean: -0.15 * snap, roll: -0.2 * snap,
    zOff: -0.15 * snap, earsBack: 0.8 * snap, tail: 0.3, rollRate: 18,
  });
  p.splay = [0.45 * snap, 0.1 * snap];
  p.legs = [-0.5 * snap, 0.2 * snap, null, null];
}

/** Its poise broken: it reels, legs braced wide, head shaking. */
function reelPose(p: WolfPose, t: number): void {
  Object.assign(p, {
    headPitch: 0.2, headDrop: 0.1, lean: -0.1, roll: Math.sin(t * 11) * 0.12, headYaw: Math.sin(t * 17) * 0.3,
    tail: 0, jaw: 0.35, crouch: 0.1, earsBack: 0.6,
  });
  p.splay = [0.3, 0.25];
}

/** Worn out, down for the one big blow: flat on its side, legs out, head on the ground; it scrambles up after. */
function downPose(p: WolfPose, t: number): void {
  Object.assign(p, {
    roll: 1.25 * ease(ramp(t, 0, 0.22)), crouch: 0.28, headPitch: 0.35, headDrop: 0.2, jaw: 0.4, tail: 0,
    rollRate: 16, earsBack: 0.9,
  });
  // Paws twitch as it lies there.
  p.legs = [-0.6 + Math.sin(t * 9) * 0.08, -0.4, 0.5, 0.7];
}

/** Dying: its legs give first, then it falls onto its side, legs out. */
function deadPose(p: WolfPose, t: number): void {
  const fall = ease(ramp(t, 0.12, 0.5)), buckle = ease(ramp(t, 0, 0.18));
  Object.assign(p, {
    roll: (Math.PI / 2) * fall, crouch: 0.22 * buckle - 0.08 * fall, headPitch: 0.2 + 0.2 * buckle,
    headDrop: 0.15 * buckle, rollRate: 20, tail: 0, jaw: 0.3, earsBack: 0.8,
  });
  p.legs = [0.3 * fall, 0.3 * fall, 0.3 * fall, 0.3 * fall];
  p.splay = [0.3 * buckle * (1 - fall), 0.2 * buckle * (1 - fall)];
}
