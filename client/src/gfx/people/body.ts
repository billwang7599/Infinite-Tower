/** The body under the clothes: one athletic build everyone shares, slightly big-headed, about three heads tall. */
import type { Build, Limb, Skeleton } from "./pose.js";
import type { Part } from "./render.js";
import { ball, tube, type Ring, type Shape, type TubeOptions } from "./shape.js";
import { mix, placed, type Frame, type V3 } from "./space.js";

export const PERSON: Build = {
  hipY: 30.6, thigh: 14, shin: 13.2, hipX: 3.5, shoulderX: 7.9, shoulderUp: 14.8, neckUp: 17.4, upperArm: 10.2, foreArm: 9.4, bulk: 1, stride: 1,
  ankle: [4, 1], headAhead: 0,
};

export const at = (x: number, y: number, z: number, w: number, d: number, back?: number, arc?: Ring["arc"]): Ring =>
  ({ at: [x, y, z], w, d, ...(back === undefined ? {} : { back }), ...(arc ? { arc } : {}) });

/** Rings up the trunk, in the hips' space, those above the waist turning with the chest. */
export function trunk(s: Skeleton, rings: readonly Ring[], options?: TubeOptions): Shape {
  const { bulk } = s.build, set = rings.map((r) => {
    const k = Math.max(0, Math.min(1, (r.at[1] - 1) / 10));
    const low = placed({ ...s.hips }, r.at), high = placed(s.chest, [r.at[0], r.at[1] + s.pose.breath * 0.8 * k, r.at[2]]);
    return { ...r, at: mix(low, high, k), w: r.w * bulk, d: r.d * bulk, ...(r.back === undefined ? {} : { back: r.back * bulk }) };
  });
  return tube(set, mix(s.hips.x, s.chest.x, 0.7), { sides: 22, ...options });
}

/** A tube down a limb: each ring is how far along (0 the top, 1 the middle joint, 2 its end) and how thick. */
export function along(limb: Limb, rings: readonly (readonly [t: number, w: number, d?: number])[], side: V3,
  options?: TubeOptions): Shape {
  const spot = (t: number): V3 => t <= 1 ? mix(limb.from, limb.mid, t) : mix(limb.mid, limb.end, t - 1);
  return tube(rings.map(([t, w, d = w]) => ({ at: spot(t), w, d })), side, { sides: 12, ...options });
}

export const TRUNK: readonly Ring[] = [
  at(0, -3, 0, 6, 4.2), at(0, 0, -0.1, 6.4, 4.4), at(0, 3.5, 0.2, 5.4, 3.8), at(0, 6.5, 0.4, 5.1, 3.7),
  at(0, 10, 0.6, 6.4, 4.5), at(0, 13, 0.4, 7.3, 4.6), at(0, 15.2, 0, 6.8, 3.9), at(0, 16.8, -0.2, 4.6, 3.1),
  at(0, 18, -0.3, 2.9, 2.7),
];

export function neck(s: Skeleton): Part {
  const base = placed(s.chest, [0, 15.5, -0.6]), top = placed(s.head, [0, 3, -1]);
  return { shape: tube([{ at: base, w: 3, d: 2.7 }, { at: top, w: 2.6, d: 2.5 }], s.chest.x), ink: "skin", bias: -0.55, group: "neck" };
}

/** A relaxed hand: the palm, curled fingers as one soft shape, and a thumb toward the front. */
export function hand(limb: Limb, ink = "skin"): Part[] {
  const f: Frame = limb.frame;
  return [
    {
      shape: tube([[0.6, 1.25, 1.35], [-1.2, 1.5, 1.9], [-3, 1.45, 1.95], [-4.4, 1.1, 1.4], [-5, 0, 0]].map(([y, w, d], i) =>
        ({ at: placed(f, [0, y!, 0.1 + i * 0.12]), w: w!, d: d! })), f.x, { sides: 10 }),
      ink, group: "hand", weight: 1.15,
    },
    {
      shape: tube([[-0.8, 1.3, 0.75], [-2.2, 2, 0.75], [-3.2, 2.1, 0.5], [-3.7, 2.1, 0]].map(([y, z, r]) =>
        ({ at: placed(f, [0, y!, z!]), w: r!, d: r! })), f.x, { sides: 8 }),
      ink, group: "hand",
    },
  ];
}

/** A fist round something held. */
export function fist(limb: Limb, ink = "skin"): Part {
  return { shape: ball(limb.frame, [0, -2, 0.4], [1.8, 2.3, 2.1], 10), ink, weight: 1.2, group: "hand" };
}
