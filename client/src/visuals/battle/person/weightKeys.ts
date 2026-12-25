import type { Vec3, Way } from "@infinite-tower/shared";

/**
 * The keys of a fighter's weight (weight.ts lays them on): each stance, and each swing at its turning points.
 * Written for a sword in the right hand (`front` the left foot, `back` the right), mirrored for the left.
 */
export interface Foot {
  /** On the ground (m) from under the body's middle, `y` how far it's lifted. */
  at: Vec3;
  /** Toes out to the right (rad), and the heel up off them. */
  turn: number;
  heel: number;
}
export interface Weight {
  /** The pelvis from over the body's middle (m), `y` how far it sinks. */
  pelvis: Vec3;
  hips: Vec3;
  spine: Vec3;
  chest: Vec3;
  /** The free hand (m): across from the middle and ahead, `y` from the shoulder's height. */
  free: Vec3;
  front: Foot;
  back: Foot;
  /** The least (m) from a shoulder to the hilt its hand holds: nearer, the body stays back, so the arm opens out. */
  armM: number;
}

type Three = readonly [number, number, number];
interface Keys { pelvis?: Three; hips?: Three; spine?: Three; chest?: Three; free?: Three; front?: readonly number[]; back?: readonly number[]; arm?: number }

/** A foot's five: across, ahead, turned out, heel up, lifted. */
const CHANNELS = 26;
const flat = (k: Required<Keys>): number[] =>
  [...k.pelvis, ...k.hips, ...k.spine, ...k.chest, ...k.free, ...k.front, ...k.back, k.arm];
const vec = (n: readonly number[], i: number): Vec3 => ({ x: n[i]!, y: n[i + 1]!, z: n[i + 2]! });
const footOf = (n: readonly number[], i: number): Foot =>
  ({ at: { x: n[i]!, y: n[i + 4]!, z: n[i + 1]! }, turn: n[i + 2]!, heel: n[i + 3]! });
export const weightOf = (n: readonly number[]): Weight => ({ pelvis: vec(n, 0), hips: vec(n, 3), spine: vec(n, 6),
  chest: vec(n, 9), free: vec(n, 12), front: footOf(n, 15), back: footOf(n, 20), armM: n[25]! });

/** The ready stance: side-on, feet apart, knees soft, the free hand up before the ribs. */
const READY: Required<Keys> = {
  pelvis: [0.01, 0.05, -0.09], hips: [0.02, 0.24, 0], spine: [0.06, -0.06, 0], chest: [0.08, -0.06, 0],
  free: [-0.2, -0.28, 0.32], front: [-0.13, 0.13, -0.05, 0, 0], back: [0.17, -0.28, 0.7, 0, 0], arm: 0.36,
};
const from = (base: Required<Keys>, k: Keys): Required<Keys> => ({ ...base, ...k });

/** A swing's weight at the drive (coiled), the hit, the end of its live time and its end. */
interface Drive { start?: Keys; coil: Keys; hit: Keys; through: Keys; end: Keys }
const DRIVES: Record<Way, Drive> = {
  tb: {
    coil: { pelvis: [0.005, 0.06, -0.13], hips: [-0.06, 0.38, 0.04], spine: [-0.1, 0.06, -0.03], chest: [-0.14, 0.06, -0.04],
      free: [-0.27, -0.1, 0.24], front: [-0.13, 0.13, -0.05, 0, 0], back: [0.17, -0.3, 0.75, 0, 0], arm: 0.3 },
    hit: { pelvis: [-0.02, 0.075, -0.05], hips: [0.04, 0, 0], spine: [0.1, -0.04, 0.02], chest: [0.1, -0.06, 0.03],
      free: [-0.36, -0.36, 0.02], front: [-0.14, 0.258, 0, 0, 0], back: [0.17, -0.32, 0.55, 0.35, 0], arm: 0.42 },
    through: { pelvis: [-0.03, 0.11, -0.05], hips: [0.08, -0.16, 0], spine: [0.16, -0.06, 0.03], chest: [0.16, -0.06, 0.04],
      free: [-0.4, -0.42, -0.14], front: [-0.14, 0.29, 0, 0, 0], back: [0.16, -0.32, 0.5, 0.6, 0], arm: 0.44 },
    end: { pelvis: [-0.02, 0.09, -0.07], hips: [0.06, -0.02, 0], spine: [0.12, -0.05, 0.02], chest: [0.12, -0.05, 0.02],
      free: [-0.32, -0.36, 0.04], front: [-0.14, 0.234, 0, 0, 0], back: [0.17, -0.31, 0.6, 0.3, 0], arm: 0.39 },
  },
  bt: {
    coil: { pelvis: [0.05, 0.105, -0.15], hips: [0.1, 0.36, -0.03], spine: [0.16, 0.08, -0.06], chest: [0.14, 0.06, -0.06],
      free: [-0.24, -0.2, 0.3], front: [-0.13, 0.13, -0.05, 0, 0], back: [0.18, -0.3, 0.75, 0, 0], arm: 0.3 },
    hit: { pelvis: [-0.03, 0.065, -0.01], hips: [0, -0.02, 0.03], spine: [0, -0.04, 0.04], chest: [-0.04, -0.06, 0.04],
      free: [-0.36, -0.34, 0.02], front: [-0.14, 0.234, 0, 0, 0], back: [0.17, -0.3, 0.55, 0.4, 0], arm: 0.42 },
    through: { pelvis: [-0.04, 0.03, 0.05], hips: [-0.06, -0.24, 0.04], spine: [-0.1, -0.08, 0.05], chest: [-0.14, -0.1, 0.06],
      free: [-0.4, -0.4, -0.12], front: [-0.14, 0.234, 0, 0, 0], back: [0.16, -0.28, 0.45, 0.65, 0], arm: 0.44 },
    end: { pelvis: [-0.02, 0.05, -0.01], hips: [-0.02, -0.04, 0.02], spine: [-0.03, -0.06, 0.02], chest: [-0.05, -0.06, 0.03],
      free: [-0.32, -0.34, 0.06], front: [-0.14, 0.202, 0, 0, 0], back: [0.17, -0.28, 0.55, 0.35, 0], arm: 0.39 },
  },
  rl: {
    start: { hips: [0.02, 0.14, 0], pelvis: [-0.01, 0.05, -0.09] },
    coil: { pelvis: [0, 0.095, -0.13], hips: [0.04, 0.24, 0.04], spine: [0.08, -0.04, 0.02], chest: [0.08, -0.04, -0.02],
      free: [-0.2, -0.18, 0.32], front: [-0.13, 0.13, 0.05, 0, 0], back: [0.18, -0.3, 0.8, 0, 0], arm: 0.3 },
    hit: { pelvis: [-0.03, 0.085, -0.01], hips: [0.06, -0.12, 0.03], spine: [0.1, -0.04, 0.03], chest: [0.1, -0.06, 0.03],
      free: [-0.4, -0.3, 0.04], front: [-0.16, 0.25, -0.05, 0, 0], back: [0.17, -0.3, 0.5, 0.35, 0], arm: 0.42 },
    through: { pelvis: [-0.07, 0.09, 0.02], hips: [0.06, -0.2, 0.05], spine: [0.1, -0.04, 0.05], chest: [0.1, -0.04, 0.05],
      free: [-0.42, -0.34, -0.16], front: [-0.16, 0.266, -0.1, 0, 0], back: [0.15, -0.28, 0.35, 0.65, 0], arm: 0.44 },
    end: { pelvis: [-0.04, 0.075, -0.02], hips: [0.04, -0.08, 0.03], spine: [0.08, -0.04, 0.03], chest: [0.08, -0.04, 0.03],
      free: [-0.34, -0.32, 0.02], front: [-0.15, 0.218, -0.05, 0, 0], back: [0.16, -0.28, 0.5, 0.35, 0], arm: 0.39 },
  },
  lr: {
    coil: { pelvis: [-0.06, 0.085, -0.11], hips: [0.06, -0.2, 0.03], spine: [0.08, 0, 0.04], chest: [0.06, 0, 0.04],
      free: [-0.27, -0.34, 0.1], front: [-0.15, 0.12, -0.15, 0, 0], back: [0.17, -0.28, 0.5, 0.3, 0], arm: 0.3 },
    hit: { pelvis: [0, 0.08, -0.02], hips: [0.06, 0.08, -0.02], spine: [0.09, 0.02, -0.02], chest: [0.08, 0.04, -0.02],
      free: [-0.38, -0.26, 0.06], front: [-0.15, 0.226, 0.1, 0, 0], back: [0.18, -0.3, 0.65, 0.2, 0], arm: 0.42 },
    through: { pelvis: [0.04, 0.085, 0], hips: [0.06, 0.34, -0.05], spine: [0.1, 0.08, -0.05], chest: [0.08, 0.1, -0.05],
      free: [-0.44, -0.2, -0.04], front: [-0.15, 0.242, 0.2, 0, 0], back: [0.19, -0.3, 0.85, 0, 0], arm: 0.44 },
    end: { pelvis: [0.02, 0.07, -0.04], hips: [0.04, 0.26, -0.03], spine: [0.08, 0.02, -0.03], chest: [0.08, 0.03, -0.03],
      free: [-0.33, -0.25, 0.1], front: [-0.14, 0.194, 0.1, 0, 0], back: [0.18, -0.29, 0.78, 0, 0], arm: 0.39 },
  },
  stab: {
    coil: { pelvis: [0.05, 0.085, -0.17], hips: [0.04, 0.34, 0], spine: [0.06, 0.08, 0], chest: [0.06, 0.1, 0],
      free: [-0.2, -0.22, 0.32], front: [-0.13, 0.14, -0.05, 0, 0], back: [0.18, -0.31, 0.8, 0, 0], arm: 0.3 },
    hit: { pelvis: [-0.02, 0.11, 0.03], hips: [0.08, -0.14, 0], spine: [0.1, -0.04, 0], chest: [0.1, -0.06, 0],
      free: [-0.38, -0.34, -0.12], front: [-0.14, 0.322, 0, 0, 0], back: [0.17, -0.35, 0.55, 0.45, 0], arm: 0.42 },
    through: { pelvis: [-0.02, 0.12, 0.05], hips: [0.1, -0.2, 0], spine: [0.12, -0.06, 0], chest: [0.12, -0.08, 0],
      free: [-0.4, -0.38, -0.22], front: [-0.14, 0.338, 0, 0, 0], back: [0.16, -0.35, 0.5, 0.6, 0], arm: 0.44 },
    end: { pelvis: [-0.01, 0.09, -0.02], hips: [0.06, -0.02, 0], spine: [0.1, -0.05, 0], chest: [0.1, -0.05, 0],
      free: [-0.3, -0.33, 0.02], front: [-0.14, 0.258, 0, 0, 0], back: [0.17, -0.32, 0.6, 0.3, 0], arm: 0.39 },
  },
};
export const SWING_WEIGHTS = Object.fromEntries(Object.entries(DRIVES).map(([way, d]) =>
  [way, [from(READY, d.start ?? {}), from(READY, d.coil), from(READY, d.hit), from(READY, d.through), from(READY, d.end)].map(flat)])) as Record<Way, number[][]>;

export const READY_WEIGHT: Weight = weightOf(flat(READY));
if (flat(READY).length !== CHANNELS) throw new Error("weightKeys.ts: a key is missing a number");

/** Braced behind the guard: low and wide, the back leg set, the chest rounded in behind it. */
export const BLOCK = weightOf(flat(from(READY, {
  pelvis: [0, 0.07, -0.1], hips: [0.08, 0.2, 0], spine: [0.12, -0.06, 0], chest: [0.12, -0.08, 0],
  front: [-0.15, 0.17, -0.05, 0, 0], back: [0.19, -0.34, 0.7, 0, 0],
})));
/** Behind a shield, its shoulder is turned to the blow and leant in under it. */
export const SHIELD_BLOCK = weightOf(flat(from(READY, {
  pelvis: [-0.06, 0.09, -0.05], hips: [0.08, 0.28, 0.03], spine: [0.14, -0.02, 0.04], chest: [0.12, -0.04, 0.05],
  front: [-0.15, 0.2, 0, 0, 0], back: [0.19, -0.35, 0.8, 0.15, 0],
})));

/** Struck: thrown onto the back foot, folded round the blow, the free arm flung out; it rights itself after. */
export const STRUCK = weightOf(flat(from(READY, {
  pelvis: [0.03, 0.07, -0.11], hips: [0.14, 0.34, -0.03], spine: [0.1, 0.05, -0.06], chest: [0.02, 0.1, -0.08],
  free: [-0.46, -0.12, 0.12], front: [-0.13, 0.1, -0.1, 0, 0.03], back: [0.2, -0.45, 0.85, 0, 0],
})));
/** Its guard broken: slumped over soft knees, the free arm hanging. */
export const DAZED = weightOf(flat(from(READY, {
  pelvis: [0, 0.1, -0.09], hips: [0.06, 0.1, 0.02], spine: [0.2, -0.04, 0.04], chest: [0.22, -0.04, 0.05],
  free: [-0.3, -0.58, 0.14], front: [-0.16, 0.09, -0.15, 0, 0], back: [0.18, -0.27, 0.6, 0, 0],
})));

/** A dodge's long step (m, rad): how low, how far the feet reach and trail, how they skim the ground. */
export const DODGE = { sinkM: -0.05, reachM: 0.3, aheadM: 0.16, trailM: 0.36, wideM: 0.1, skimM: 0.05, heelRad: 0.8, bendRad: 0.12,
  /** To a side: it sinks deeper, and passes clear of the hand its sword stays in. */
  asideSinkM: 0.05, asideM: 0.05, asideBackM: 0.03 };
