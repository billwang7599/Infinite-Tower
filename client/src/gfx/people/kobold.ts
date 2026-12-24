/** The Kobold Swordsman: a small lizard of a soldier, stooped, on its toes, its tail out behind to balance it. */
import { along, at } from "./body.js";
import { band, belt, creased, flap, pauldron, sleeves, strap } from "./clothes.js";
import { held } from "./gear.js";
import { PEOPLE_RAMPS } from "./ramps.js";
import type { Person } from "./people.js";
import type { Skeleton } from "./pose.js";
import { STANCES } from "./stances.js";
import { DEEP, onPicture, LIGHT, OUTLINE, BASE, SHINE, type Part, type Stamp, type View } from "./render.js";
import { ball, tube, type Ring } from "./shape.js";
import { joint, mix, placed, type Frame, type V3 } from "./space.js";

const scales = (u: number, v: number): number => ((Math.floor(v * 14) + Math.floor(u * 12)) % 4 === 0 ? -0.35 : 0);
/** A spine or a claw: from its root to its tip. */
const spike = (f: Frame, root: V3, tip: V3, r: number, ink: string, bias = 0): Part => ({
  shape: tube([{ at: placed(f, root), w: r, d: r }, { at: placed(f, mix(root, tip, 0.55)), w: r * 0.7, d: r * 0.7 }, { at: placed(f, tip), w: 0, d: 0 }], f.x, { sides: 7 }),
  ink, bias, weight: 1.4,
});

/** The head's rings run from the back of the skull out to the snout; its jaw hangs under it, pale. */
function head(s: Skeleton): Part[] {
  const f = joint(s.head, [0, 0, 0], 0.06), snout = (z: number, y: number, w: number, d: number, under = d): Ring => ({ at: placed(f, [0, y, z]), w, d: under, back: d });
  const paired = (make: (m: 1 | -1) => Part[]) => ([1, -1] as const).flatMap(make);
  return [
    {
      shape: tube([snout(-9, 10, 0, 0), snout(-7.6, 10, 5, 4.6), snout(-3, 10.6, 8.2, 7.2), snout(1.6, 10.2, 8.4, 7), snout(6, 8.6, 6.8, 5, 4.4),
        snout(10.5, 7, 5, 3.4, 2.4), snout(14, 6.4, 4, 2.7, 1.8), snout(16, 6, 2.6, 1.6, 1.2), snout(16.8, 5.8, 0, 0)], f.x, { sides: 22, smooth: 3 }),
      ink: "scale", group: "khead", form: 0.8,
      paint: (u, v) => (v > 0.82 && Math.abs(Math.abs(u - 0.75) - 0.09) < 0.025 && v < 0.95 ? -2 : 0) + (u > 0.6 && u < 0.9 && v < 0.55 ? 0.35 : 0),
    },
    {
      shape: tube([snout(-1.5, 5, 0, 0), snout(0.4, 4.6, 5.4, 2.4), snout(6, 4.2, 5.4, 2.2), snout(11.5, 4.3, 3.9, 1.7), snout(14.2, 4.6, 2.5, 1.2), snout(15.2, 4.8, 0, 0)], f.x, { sides: 16 }),
      ink: "belly", group: "kjaw", bias: -0.2,
    },
    ...paired((m) => [
      { shape: tube([[m * 4.6, 15.4, -1.6, 2], [m * 7.6, 17.6, -5.6, 1.8], [m * 9.4, 18.8, -10.4, 1.3], [m * 9, 20.6, -14.6, 0]].map(([x, y, z, r]) =>
        ({ at: placed(f, [x!, y!, z!]), w: r!, d: r! })), f.x, { sides: 9 }), ink: "horn", weight: 1.2, paint: (_, v) => (Math.floor(v * 7) % 2 ? -0.7 : 0.15) },
      spike(f, [m * 7.4, 7.6, -2.4], [m * 11.6, 8.4, -7.6], 1.7, "scale", 0.4),
      spike(f, [m * 7, 4.8, -1.6], [m * 10, 3.8, -5.6], 1.3, "scale", 0.2),
      // The heavy brow, and two teeth past the lip.
      { shape: tube([[m * 2.6, 13.6, 6.4, 0.6], [m * 5.6, 14.6, 4.6, 1.5], [m * 8.4, 13.4, 0.6, 0.4]].map(([x, y, z, r]) => ({ at: placed(f, [x!, y!, z!]), w: r!, d: r! })), f.z, { sides: 8 }),
        ink: "scale", bias: 0.7, group: "khead", weight: 1.3 },
      spike(f, [m * 2.9, 5, 13], [m * 3.1, 2.4, 13.4], 0.8, "cream"),
    ]),
    ...[[17.4, -0.4], [17, -4.4], [15, -7.6]].map(([y, z]) => spike(f, [0, y! - 1, z!], [0, y! + 3, z! - 3.4], 1.5, "rust")),
  ];
}

function tail(s: Skeleton): Part[] {
  const { stream, sway } = s.pose, f = s.hips, drop = 1 - stream * 0.6;
  const line = [[0, 0, -1, 4.4], [0, -2.4, -7, 3.6], [1.4, -6.4, -13, 2.7], [3.4, -9, -19, 1.8], [6, -8.4, -24.4, 0.9], [7.6, -6.4, -27.4, 0]]
    .map(([x, y, z, r], i) => ({ at: placed(f, [(x! * 0.8 + sway * i * 0.9), y! * drop, z!]), r: r! }));
  return [
    { shape: tube(line.map(({ at: p, r }) => ({ at: p, w: r, d: r })), f.x, { sides: 12, smooth: 3 }), ink: "scale", paint: (u, v) => scales(u, v * 1.6) - (u > 0.05 && u < 0.45 ? 0.4 : 0) },
    ...[1, 2, 3].map((i): Part => spike({ ...f, at: line[i]!.at }, [0, line[i]!.r - 0.6, 0], [0, line[i]!.r + 2.8 - i * 0.3, -2.6], 1.3, "rust")),
  ];
}

function legs(s: Skeleton): Part[] {
  return s.legs.flatMap((leg, i): Part[] => {
    // The long foot from the raised heel down to the toes, whichever way the ankle's turned.
    const f = leg.frame, ground = 7, foot = [0, -ground + 1.5, 4.6] as const;
    return [
      { shape: along(leg, [[-0.08, 3.2], [0.3, 4.7], [0.7, 3.8], [1, 2.8], [1.3, 2.6], [1.7, 1.8], [2, 1.7]], s.hips.x), ink: "scale", group: `leg${i}`, paint: scales },
      { shape: tube([{ at: f.at, w: 1.8, d: 1.8 }, { at: placed(f, [0, -3.2, 2.2]), w: 1.7, d: 1.6 }, { at: placed(f, foot), w: 2.6, d: 1.5 }, { at: placed(f, [0, -ground + 1.2, 7]), w: 2.2, d: 1.1 }], f.x), ink: "scale", group: `leg${i}`, bias: -0.2 },
      ...[-2, 0, 2].map((x): Part => ({ ...spike(f, [x, -ground + 1.3, 6.4], [x * 1.25, -ground + 0.5, 10], 1.15, "horn"), group: `leg${i}` })),
      { ...band(leg, s.hips.x, 1.42, 1.78, 2.6, "hide", 0, 2.2), group: `wrap${i}` },
    ];
  });
}

const TORSO: readonly Ring[] = [
  at(0, -3, 0, 5.4, 4.4), at(0, 1, 0, 6, 4.8), at(0, 5, 0.6, 6, 5), at(0, 9, 1.4, 7, 5.6), at(0, 12, 1.8, 6.8, 5), at(0, 14, 2.4, 4.8, 4), at(0, 16, 4, 3.8, 3.8),
];

const claws = (s: Skeleton): Part[] => s.arms.flatMap((arm, i): Part[] => [
  { shape: ball(arm.frame, [0, -1.8, 0.4], [1.9, 2.4, 2.1], 10), ink: "scale", bias: 0.2, group: `hand${i}`, weight: 1.2 },
  ...(i === 0 ? [-1, 0.4, 1.8].map((z): Part => spike(arm.frame, [0, -3.4, z], [0, -6.2, z + 0.9], 0.8, "horn")) : []),
]);

const EYE: Stamp["inks"] = { L: ["scale", OUTLINE], d: ["scale", DEEP], e: ["ember", BASE], E: ["ember", LIGHT], g: ["ember", SHINE], P: ["line", OUTLINE] };
/** An amber eye with an upright slit; the last rows sit on the snout's side. */
const EYES = {
  front: ["LLLL.", "LgPeL", ".EPed", "..dd."], side: ["LLLLL", "LgPEe", "LEPed", ".ddd."],
} as const;

/** From the front: two nostrils at the snout's end and the lip under them. */
const SNOUT = [".d..d.", "......", "dddddd"];

function face(s: Skeleton, view: View): Stamp[] {
  const f = joint(s.head, [0, 0, 0], 0.06), turn = Math.atan2(Math.sin(view.yawRad), Math.cos(view.yawRad));
  const [tipX, tipY] = onPicture(placed(f, [0, 6.6, 15]), view);
  const snout: Stamp[] = Math.abs(turn) < 0.4 ? [{ at: [Math.round(tipX), Math.round(tipY)], rows: SNOUT, inks: EYE, over: ["scale"] }] : [];
  return snout.concat(([1, -1] as const).flatMap((m): Stamp[] => {
    // The eye looks out to its own side a little: it's seen from ahead of it to a little behind.
    const off = Math.atan2(Math.sin(turn + m * 0.95), Math.cos(turn + m * 0.95));
    if (Math.abs(off) > 1.42) return [];
    const [x, y] = onPicture(placed(f, [m * 6.6, 11.6, 4.8]), view), rows = Math.abs(off) < 0.75 ? EYES.side : EYES.front;
    const outward = m === 1 ? 1 : -1;
    return [{ at: [Math.round(x - 0.5), Math.round(y) - 1], rows: outward === 1 ? rows.map((r) => [...r].reverse().join("")) : rows, inks: EYE, over: ["scale"] }];
  }));
}

export const koboldSwordsman: Person = {
  build: {
    hipY: 20, thigh: 9.6, shin: 9, hipX: 4.2, shoulderX: 7.6, shoulderUp: 11.4, neckUp: 12.6, upperArm: 8.6, foreArm: 8.2, bulk: 1,
    stride: 0.72, ankle: [7, 5], headAhead: 3.4, size: 1.2,
  },
  face: { eyes: "bright", mouth: "firm" },
  colours: { skin: PEOPLE_RAMPS.scale, hair: PEOPLE_RAMPS.rust, iris: PEOPLE_RAMPS.ember },
  parts: (s) => {
    const trunk = TORSO.map((r) => ({ ...r, at: placed(s.chest, [r.at[0], r.at[1] + s.pose.breath * 0.6, r.at[2]]) }));
    const tunic = TORSO.slice(0, 6).map((r) => ({ ...r, w: r.w + 0.7, d: r.d + 0.7, at: placed(s.chest, r.at) }));
    return [
      ...head(s), ...tail(s), ...legs(s),
      { shape: tube(trunk, s.chest.x, { sides: 20 }), ink: "scale", paint: scales },
      { shape: tube(tunic, s.chest.x, { sides: 20 }), ink: "scarlet", bias: -0.35, group: "top", paint: creased([[0.34, 0.2, 0.31, 0.7, 0.025, -0.8], [0.15, 0.3, 0.18, 0.8, 0.02, -0.8], [0.7, 0.2, 0.74, 0.8, 0.02, -0.8], [0.85, 0.3, 0.8, 0.8, 0.02, -0.8]]) },
      // Its pale throat at the tunic's open neck.
      { shape: tube([at(0, 9.6, 6.4, 1.2, 1.4), at(0, 12, 6, 2.8, 1.6), at(0, 14.6, 6, 3.2, 2)].map((r) => ({ ...r, at: placed(s.chest, r.at) })), s.chest.x), ink: "belly", paint: (_, v) => (Math.floor(v * 5) % 2 ? -0.7 : 0) },
      ...flap(s, "scarlet", true, 4.2, 10, 0, "gilt"), ...flap(s, "scarlet", false, 4, 9, 0, "gilt"),
      ...belt(s, "bark", "gilt", 1.6, 1.3, 1.4), strap(s, "hide", 1, 1.4),
      ...sleeves(s, "scale", 1.98, 0.1), ...pauldron(s, -1, "blade", "bark"),
      band(s.arms[1], s.chest.x, 1.35, 1.95, 2.7, "hide"), band(s.arms[0], s.chest.x, 1.5, 1.95, 2.5, "bark"),
      ...claws(s), ...held(s, "kobold-blade", 1), ...[[13, -4.6], [8.6, -5.4], [4, -5]].map(([y, z]) => spike(s.chest, [0, y! - 1, z! + 1], [0, y! + 2.4, z! - 3.4], 1.6, "rust")),
    ];
  },
  loads: [null, "blade"], stance: STANCES.kobold,
  stamps: face,
};
