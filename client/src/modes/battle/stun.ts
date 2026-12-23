import { clamp } from "@infinite-tower/shared";

export const STUN_CUE = {
  fullStrengthTime: 1, minStrength: 0.35, newStunRiseTime: 0.05, fadeInTime: 0.06, fadeOutTime: 0.25,
};

export interface Stun {
  left: number;
  of: number;
  age: number;
  strength: number;
  shown: number;
}

export const noStun = (): Stun =>
  ({ left: 0, of: 0, age: 0, strength: 0, shown: 0 });

export function followStun(stun: Stun, hitstun: number, dt: number): void {
  const C = STUN_CUE;
  if (hitstun > 0 && (stun.left <= 0 || hitstun > stun.left + C.newStunRiseTime)) {
    Object.assign(stun, { of: hitstun, age: 0 });
  } else {
    stun.of = Math.max(stun.of, hitstun);
    stun.age += dt;
  }
  stun.left = hitstun;
  stun.strength = stun.of > 0 ? clamp(stun.of / C.fullStrengthTime, C.minStrength, 1) : 0;
  const fadeOutTime = Math.min(C.fadeOutTime, stun.of / 2);
  stun.shown = hitstun > 0 ? Math.min(1, stun.age / C.fadeInTime, hitstun / fadeOutTime) : 0;
}
