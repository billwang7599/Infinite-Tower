/** What people hold and carry (shared's WornGear), made once and put in the hand, on the arm or on the back. */
import type { ItemId, WornGear } from "@infinite-tower/shared";
import { at } from "./body.js";
import { headFrame } from "./head.js";
import type { Limb, Load, Skeleton } from "./pose.js";
import type { Part } from "./render.js";
import { ball, ringsIn, tube, type Ring } from "./shape.js";
import { add, aimed, joint, placed, times, turned, unit, type Frame, type V3 } from "./space.js";

type Held =
  | { kind: "blade"; long: number; wide: number; blade: string; hilt: string; grip?: number }
  | { kind: "bow" } | { kind: "shield" } | { kind: "book" };

/** Every item a hand can hold. */
export const HELD: Readonly<Partial<Record<ItemId, Held>>> = {
  "wooden-sword": { kind: "blade", long: 21, wide: 1.5, blade: "oak", hilt: "bark" },
  sword: { kind: "blade", long: 22, wide: 1.5, blade: "blade", hilt: "gilt" },
  "kobold-blade": { kind: "blade", long: 21, wide: 1.8, blade: "blade", hilt: "hide" },
  longsword: { kind: "blade", long: 30, wide: 1.6, blade: "blade", hilt: "gilt", grip: 6 },
  greatsword: { kind: "blade", long: 40, wide: 2.5, blade: "blade", hilt: "hide", grip: 8 },
  "kobold-greatsword": { kind: "blade", long: 39, wide: 2.9, blade: "blade", hilt: "bark", grip: 8 },
  "training-bow": { kind: "bow" },
  "wooden-shield": { kind: "shield" },
  skillbook: { kind: "book" },
};

/** Longer than this a blade is carried up against the shoulder: held low it would run through the ground. */
const LOW_CARRY = 26;

function blade(arm: Limb, out: 1 | -1, h: Extract<Held, { kind: "blade" }>): Part[] {
  const palm = placed(arm.frame, [0, -2, 0.5]), low = h.long <= LOW_CARRY;
  const way = low ? unit(add(turned(arm.frame, [0, -0.78, 0.6]), [out * 0.18, 0, 0])) : unit([out * 0.4, 0.82, -0.46]);
  const f = aimed(palm, add(palm, way), low ? turned(arm.frame, [0, 0.6, 0.78]) : [0, 0.25, 0.96]), grip = h.grip ?? 4;
  // Its flat turned partly to the side, so from no way round is it only an edge.
  const flat = unit(add(times(f.x, 0.75), times(f.z, 0.66))), ring = (y: number, w: number, d: number): Ring => ({ at: placed(f, [0, y, 0]), w, d });
  return [
    {
      shape: tube([ring(2.6, h.wide, 0.6), ring(h.long * 0.75, h.wide * 0.92, 0.55), ring(h.long * 0.9, h.wide * 0.7, 0.5), ring(h.long, 0, 0)],
        flat, { sides: 8, smooth: 2 }),
      ink: h.blade, weight: 1.7, form: 0.5, bias: 0.35,
      // One bevel in the light, the other out of it.
      paint: (u) => (Math.cos(u * 2 * Math.PI) < 0 ? 0.75 : -0.65),
    },
    { shape: tube([ring(-grip + 1, 0.9, 0.9), ring(2.4, 0.9, 0.9)], flat, { sides: 8, smooth: 1 }), ink: "bark", weight: 1.3 },
    { shape: ball({ ...f, at: placed(f, [0, -grip, 0]) }, [0, 0, 0], [1.3, 1.2, 1.3], 8), ink: h.hilt, weight: 1.3 },
    {
      shape: tube([-1, -0.8, 0.8, 1].map((t) => ({ at: add(placed(f, [0, 2.1, 0]), times(flat, t * (h.wide + 2.2))), w: 0.95, d: Math.abs(t) === 1 ? 0.7 : 0.95 })),
        f.y, { sides: 8, smooth: 1 }),
      ink: h.hilt, weight: 1.6, bias: 0.3,
    },
  ];
}

/** A round shield of boards in an iron rim, strapped to the forearm, its face turned out and forward. */
function shield(s: Skeleton, arm: Limb, out: 1 | -1): Part[] {
  const middle = add(placed(arm.frame, [0, 3.2, 0]), [out * 2, 0, 1.6]);
  const f = aimed(middle, add(middle, turned(s.chest, [out * 0.8, 0.05, 0.62])), [0, 1, 0]), r = 7.6;
  const disc = (rings: readonly (readonly [y: number, r: number])[]) =>
    tube(rings.map(([y, w]) => ({ at: placed(f, [0, y, 0]), w, d: w })), f.x, { sides: 24, smooth: 1 });
  return [
    { shape: disc([[-0.2, r - 0.6], [-0.3, r], [0.8, r + 0.1], [1.1, r - 0.9]]), ink: "blade", bias: -0.8, group: "shield", lift: 1 },
    {
      shape: disc([[0.9, r - 0.9], [1.4, r * 0.6], [1.7, 1.5], [1.7, 0]]), ink: "oak", group: "shield", lift: 1.2, form: 0.6,
      paint: (u, v) => {
        const across = Math.cos(u * 2 * Math.PI) * (1 - v) * r, board = ((across / 3.2) % 1 + 1) % 1;
        return board < 0.24 ? -1.3 : Math.floor(across / 3.2) % 2 === 0 ? 0.35 : 0;
      },
    },
    { shape: ball(f, [0, 1.8, 0], [2.1, 1.2, 2.1], 12), ink: "blade", bias: 0.2, lift: 1.4, weight: 1.2 },
    // Its back: plain boards and the strap.
    { shape: disc([[-0.4, 0], [-0.4, r - 0.4]]), ink: "oak", bias: -0.6, group: "shield", lift: 1.6 },
  ];
}

function bow(arm: Limb, out: 1 | -1): Part[] {
  const f = aimed(placed(arm.frame, [0, -2, 0.6]), add(placed(arm.frame, [0, -2, 0.6]), [out * 0.16, 1, 0.12]), [0, 0, 1]);
  const bend = [[-15, -3.4, 0.4], [-13, -1.6, 0.8], [-7, 0.9, 1], [0, 1.4, 1.15], [7, 0.9, 1], [13, -1.6, 0.8], [15, -3.4, 0.4]] as const;
  return [
    { shape: tube(bend.map(([y, z, r]) => ({ at: placed(f, [0, y, z]), w: r, d: r })), f.x, { sides: 8 }), ink: "oak", weight: 1.7, bias: 0.4 },
    { shape: tube([-14.6, 14.6].map((y) => ({ at: placed(f, [0, y, -3.2]), w: 0.4, d: 0.4 })), f.x, { sides: 5, smooth: 1 }), ink: "cream", weight: 2.2 },
    { shape: tube([-1.8, 1.8].map((y) => ({ at: placed(f, [0, y, 1.3]), w: 1.4, d: 1.4 })), f.x, { sides: 8, smooth: 1 }), ink: "hide" },
  ];
}

function book(arm: Limb, out: 1 | -1): Part[] {
  const f = joint(arm.frame, [out * 1.6, -2.4, 0.6], 0.2);
  const slab = (w: number, high: number, deep: number, x: number, ink: string, bias = 0): Part => ({
    shape: tube([at(x, -high, 0, w, deep), at(x, high, 0, w, deep)].map((r) => ({ ...r, at: placed(f, r.at) })), f.x, { square: 8, smooth: 1, sides: 16 }),
    ink, bias, weight: 1.2,
  });
  return [slab(1.5, 4, 3.2, 0, "wine"), slab(1, 4.2, 2.6, 0, "cream", -0.4), slab(1.7, 1, 1, 0, "gilt")];
}

/** How a hand is loaded by what it holds, for its arm's pose (pose.ts). */
export function loadOf(item: ItemId | undefined): Load {
  const thing = item && HELD[item];
  if (!thing) return null;
  if (thing.kind === "blade") return thing.long <= LOW_CARRY ? "blade" : "long blade";
  return thing.kind === "shield" ? "shield" : "light";
}

/** What a hand holds; `hand` 0 the left, 1 the right. */
export function held(s: Skeleton, item: ItemId | undefined, hand: 0 | 1): Part[] {
  const thing = item && HELD[item], arm = s.arms[hand], out = hand === 0 ? 1 : -1;
  if (!thing) return [];
  switch (thing.kind) {
    case "blade": return blade(arm, out, thing);
    case "shield": return shield(s, arm, out);
    case "bow": return bow(arm, out);
    case "book": return book(arm, out);
  }
}

/** A canvas sack on the back: a buckled flap, a rolled blanket on top, and its straps over the shoulders. */
function backpack(s: Skeleton): Part[] {
  const f = joint(s.chest, [0, 8.2, -4.6], 0.04), sack = (y: number, w: number, d: number): Ring => at(0, y, -d, w, d, d);
  const strapped = (x: number): Part => ({
    shape: tube([[2.5, -4.4], [6.5, 4.6], [11, 5.2], [14.6, 3.6], [16.4, 0.4], [15.4, -3.4]].map(([y, z], i) =>
      ({ at: placed(s.chest, [x * (i > 3 ? 0.92 : 1), y!, z!]), w: 1.05, d: 0.5 })), s.chest.x, { sides: 8 }),
    ink: "hide", weight: 1.5, lift: 0.5,
  });
  const roll: Ring[] = [-1, -0.92, 0.92, 1].map((t) => ({ at: placed(f, [t * 7, 7.4, -3]), w: Math.abs(t) === 1 ? 1.6 : 2.3, d: Math.abs(t) === 1 ? 1.6 : 2.3 }));
  const tie = (x: number): Part => ({
    shape: tube([-0.6, 0.6].map((t) => ({ at: placed(f, [x + t, 7.4, -3]), w: 2.6, d: 2.6 })), f.y, { smooth: 1, sides: 12 }), ink: "bark",
  });
  return [
    {
      shape: tube(ringsIn(f, [sack(-6.8, 4.4, 2), sack(-5.4, 5.8, 2.9), sack(-1, 6.1, 3.2), sack(3.6, 5.6, 2.7), sack(5.6, 4.4, 1.9)]), f.x, { square: 2.8, sides: 24 }),
      ink: "sack", paint: (u, v) => (Math.abs(u - 0.62) < 0.012 && v < 0.5 ? -0.8 : 0) - (v < 0.1 ? 0.7 : 0),
    },
    {
      shape: tube(ringsIn(f, [at(0, 0.2, -3.2, 6.3, 3.4), at(0, 3.8, -2.8, 5.9, 3.1), at(0, 5.9, -2, 4.7, 2.2)]), f.x, { square: 2.8, sides: 24 }),
      ink: "sack", bias: 0.55, group: "flap",
    },
    ...[-2.7, 2.7].flatMap((x): Part[] => [
      { shape: tube([4.6, -2.2].map((y) => ({ at: placed(f, [x, y, -6.5]), w: 0.8, d: 0.5 })), f.x, { sides: 6, smooth: 1 }), ink: "hide", weight: 1.6, lift: 0.4 },
      { shape: ball(f, [x, -1.4, -6.8], [0.95, 0.95, 0.5], 6), ink: "gilt", weight: 1.8, lift: 0.6 },
    ]),
    { shape: tube(roll, f.y, { smooth: 1 }), ink: "wine", paint: (_, v) => (v < 0.06 || v > 0.94 ? 0.6 : 0) }, tie(-3.4), tie(3.4),
    strapped(4.7), strapped(-4.7),
  ];
}

function quiver(s: Skeleton): Part[] {
  const f = joint(s.hips, [7.4, 1, -1.4], -0.35, 0, 0.12);
  return [
    { shape: tube(ringsIn(f, [at(0, -9.5, 0, 1.4, 1.4), at(0, -9, 0, 1.9, 1.9), at(0, 3, 0, 2.3, 2.3)]), f.x, { smooth: 1 }), ink: "hide", lift: 2.4 },
    { shape: tube(ringsIn(f, [at(0, 2.2, 0, 2.6, 2.6), at(0, 3.6, 0, 2.6, 2.6)]), f.x, { smooth: 1 }), ink: "bark", lift: 2.5 },
    ...[[-0.9, 0.5], [0.9, 0.2], [0, -1]].map(([x, z], i): Part => (
      { shape: tube(ringsIn(f, [at(x!, 3, z!, 0.5, 0.5), at(x!, 4.4, z!, 0.9, 0.9), at(x!, 7 + i * 0.5, z!, 0.7, 0.7)]), f.x, { smooth: 1, sides: 6 }), ink: "cream", lift: 2.4, weight: 1.4 })),
  ];
}

function woolCap(s: Skeleton): Part[] {
  const f = headFrame(s.head), rib = (u: number) => (Math.floor(u * 26) % 2 ? -0.7 : 0);
  return [
    { shape: tube(ringsIn(f, [at(0, 17, -0.6, 11.8, 11.4), at(0, 21, -0.9, 10.8, 10.4), at(0, 24.6, -1.4, 7, 6.8), at(0, 26.6, -1.8, 0, 0)]), f.x, { sides: 26 }), ink: "ashen", bias: -0.3, lift: 3 },
    { shape: tube(ringsIn(f, [at(0, 15, -0.3, 11.4, 11.2), at(0, 15.6, -0.4, 12.1, 11.8), at(0, 18, -0.6, 12, 11.6), at(0, 18.6, -0.7, 11.2, 10.8)]), f.x, { sides: 26, smooth: 1 }), ink: "ashen", paint: rib, lift: 3.2 },
    { shape: ball(f, [0, 27, -2], [2.4, 2.2, 2.4]), ink: "cream", bias: -0.3, lift: 3.4 },
  ];
}

function featheredHat(s: Skeleton): Part[] {
  const f = joint(headFrame(s.head), [0, 17.6, -0.6], -0.1, 0, 0.08);
  const plume: V3[] = [[8, 2, 2], [11.6, 6, -2], [12, 9.4, -8], [9.6, 9.8, -14], [6.4, 7, -18]];
  return [
    { shape: tube(ringsIn(f, [at(0, 0, 0, 10.8, 10.4), at(0, 4.6, 0, 10, 9.6), at(0, 8.6, -0.6, 7.6, 7.4), at(0, 9.8, -0.8, 0, 0)]), f.x, { sides: 26 }), ink: "wine", bias: 0.25, lift: 3 },
    { shape: tube(ringsIn(f, [at(0, 0.1, 0, 11.2, 10.8), at(0, 2.2, 0, 11, 10.5)]), f.x, { sides: 26, smooth: 1 }), ink: "gilt", bias: -0.3, lift: 3.2 },
    { shape: tube(ringsIn(f, [at(0, -0.5, 0, 10, 10), at(0, 0.1, 0, 17, 15.6), at(0, 0.6, 0, 16.6, 15.2), at(0, 0.8, 0, 10, 10)]), f.x, { sides: 30, smooth: 1 }), ink: "wine", lift: 3 },
    {
      shape: tube(plume.map((p, i) => ({ at: placed(f, p), w: [1, 2.2, 2.7, 2.2, 0][i]!, d: 0.8 })), unit([0.5, 0.86, 0]), { sides: 8 }), ink: "cream", bias: 0.2, lift: 3,
      paint: (u, v) => (Math.floor(v * 9 + (u % 0.5) * 2) % 3 === 0 ? -0.8 : 0), weight: 1.2,
    },
  ];
}

const CARRIED: Readonly<Partial<Record<ItemId, (s: Skeleton) => Part[]>>> = {
  "canvas-backpack": backpack, "training-quiver": quiver, "wool-cap": woolCap, "feathered-hat": featheredHat,
};

/** Every item that shows on a person. */
export const SHOWN_ITEMS = [...Object.keys(HELD), ...Object.keys(CARRIED)] as ItemId[];

export function gearParts(s: Skeleton, gear: WornGear): Part[] {
  const worn = [gear.cap, gear.head, gear.body, gear.back, gear.hip].flatMap((item) => (item && CARRIED[item]?.(s)) ?? []);
  return [...worn, ...held(s, gear.leftHand, 0), ...held(s, gear.rightHand, 1)];
}

/** A frame at a hand, for a person who always holds something of their own. */
export const palmOf = (arm: Limb): Frame => joint(arm.frame, [0, -2, 0.4]);
