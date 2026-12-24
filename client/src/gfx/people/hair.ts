/**
 * Hair as clumps: a close cap over the skull and locks laid over it, each a tapered ribbon with its own edge and its
 * own piece of the shine round the crown, so it reads as hair and not as a helmet.
 */
import { at } from "./body.js";
import { headFrame } from "./head.js";
import type { Skeleton } from "./pose.js";
import type { Part } from "./render.js";
import { ringsIn, tube, type Ring } from "./shape.js";
import { type V3 } from "./space.js";

const DEG = Math.PI / 180;
const SKULL = { y: 11, x: 9.6, z: 9, up: 12.6 };

/** A spot on the head: `az` degrees round from the face toward its left, at a height over the chin, `out` off it. */
function onHead(az: number, y: number, out: number): V3 {
  const rise = Math.max(0, y - SKULL.y) / (SKULL.up + out), k = Math.sqrt(Math.max(0, 1 - rise * rise));
  return [(SKULL.x + out) * Math.sin(az * DEG) * k, y, (SKULL.z + out) * Math.cos(az * DEG) * k - 0.3];
}

/** Where a lock runs: degrees round and height, root to tip. */
export type Spot = readonly [az: number, y: number, out?: number];

export interface Lock {
  through: readonly Spot[];
  wide: number;
  /** How thick, off the head. */
  deep?: number;
  /** Tones lighter or darker than the rest. */
  bias?: number;
  /** How far its tip gives way as the hair streams and sways, in pixels. */
  loose?: number;
  /** Where its widest part is, and how wide it still is at the root. */
  belly?: number;
  root?: number;
}

/** The band of shine round the crown: heights over the chin, wavering from clump to clump. */
const SHINE = { from: 13.6, to: 18.8 };

export function lock(s: Skeleton, l: Lock, index = 0): Part {
  const { through, wide, deep = 1.2, loose = 0, root = 0.55, belly = 0.45 } = l, last = through.length - 1;
  const rings: Ring[] = through.map(([az, y, out = 0.9], i) => {
    const t = i / last, swell = t < belly ? root + (1 - root) * (t / belly) : 1 - ((t - belly) / (1 - belly)) ** 1.5;
    const [x, py, z] = onHead(az, y, out), give = loose * t * t;
    return {
      at: [x + give * s.pose.sway * 0.7, py + give * Math.abs(s.pose.stream) * 0.35, z - give * s.pose.stream],
      w: i === last ? 0 : wide * swell, d: i === last ? 0 : deep * (0.5 + 0.5 * swell),
    };
  });
  const middle = through[last >> 1]!, side: V3 = [Math.cos(middle[0] * DEG), 0, -Math.sin(middle[0] * DEG)];
  const heights = through.map((p) => p[1]), wave = [0, 0.9, -0.5, 0.5, -0.9][index % 5]!;
  const heightAt = (v: number) => {
    const p = v * last, i = Math.min(last - 1, Math.floor(p));
    return heights[i]! + (heights[i + 1]! - heights[i]!) * (p - i);
  };
  return {
    shape: tube(ringsIn(headFrame(s.head), rings), side, { sides: 12, smooth: 4 }), ink: "hair", bias: l.bias ?? 0, form: 0.8, group: "hair", seam: true,
    paint: (u, v) => {
      const y = heightAt(v) + wave, across = Math.cos(u * 2 * Math.PI);
      // A clump's shine narrows to a point at its foot, so the band round the head is teeth, never a stripe.
      const deepIn = (y - SHINE.from) / (SHINE.to - SHINE.from), outer = Math.sin(u * 2 * Math.PI) < 0;
      const shine = outer && deepIn > 0 && deepIn < 1 && Math.abs(across + 0.2) < 0.16 + 0.55 * deepIn ? 1 : 0;
      // Each clump is a fold of its own: out of the light down its right side, and darker into the root, low and at the tip.
      const fold = across > 0.5 ? -0.85 : 0, low = Math.max(0, Math.min(1, (9 - y) / 9)) * 0.7;
      return shine + fold - low + (v < 0.12 ? -0.35 : 0) - (v > 0.86 ? 0.4 : 0);
    },
  };
}

/** The close cap under the locks: all round above the hairline, only behind the ears below it, down to `nape`; in front down to `brow`. */
export function cap(s: Skeleton, nape: number, off = 1, brow = 17.4): Part {
  const up = SKULL.up + off, ring = (y: number, w: number, front: number, back: number, arc?: Ring["arc"]) =>
    at(0, y, -0.4, w, front, back, arc);
  const round = (y: number) => Math.sqrt(Math.max(0, 1 - ((y - SKULL.y) / up) ** 2));
  const behind = [0.53, 0.97] as const, whole = [0.25, 1.25] as const;
  const rings = [
    ring(nape, 4.6, 5, 5, behind), ring(nape + 3.4, 7.6, 7, 7.8, behind), ring(9, SKULL.x + off, 9, 9.6, behind),
    ring(13, SKULL.x + off, SKULL.z + off, SKULL.z + off + 0.6, behind),
    ...([[brow - 1, [0.42, 1.08]], [brow, whole], [Math.max(20, brow + 1), whole]] as const).map(([y, arc]) =>
      ring(y, (SKULL.x + off) * round(y), (SKULL.z + off) * round(y), (SKULL.z + off + 0.8) * round(y), arc)),
    ring(22.3, (SKULL.x + off) * round(22.3), (SKULL.z + off) * round(22.3), (SKULL.z + off) * round(22.3), whole),
    ring(SKULL.y + up, 0, 0, 0, whole),
  ];
  return { shape: tube(ringsIn(headFrame(s.head), rings), s.head.x, { sides: 28, smooth: 2 }), ink: "hair", group: "hair", form: 0.8, bias: -0.35 };
}

export type HairStyle = (s: Skeleton) => Part[];

/** Both sides of the head alike, `m` 1 the left and -1 the right. */
const both = (make: (m: 1 | -1) => Lock[]): Lock[] => ([1, -1] as const).flatMap(make);

/** Where a lock of the back hangs, and where its tip ends: degrees round, height and how far off the head. */
type Tip = readonly [az: number, end: number, tip: number, out: number];

/** A back cut in two layers: `under` close to the neck and in shade, `over` from the whorl at the crown, lifted off it. */
const layers = (under: readonly Tip[], over: readonly Tip[], loose = 1): Lock[] => [
  ...under.map(([az, end, tip, out]): Lock => ({ through: [[az, 15], [az, 10.5], [az, 6, -0.6], [end, tip, out]], wide: 3.3, bias: -0.3, loose })),
  ...over.map(([az, end, tip, out], i): Lock =>
    ({ through: [[176, 23.2], [az * 0.98, 19.6, 1.5], [az, 13, 2.2], [end, tip, out]], wide: 4.1, deep: 1.7, belly: 0.55, bias: [0.15, -0.1, 0.1][i % 3]!, loose })),
];

/** Short and a little wild: a parted fringe, the ears clear, and a back in two layers whose tips flick every way. */
export const shortHair: HairStyle = (s) => {
  const fringe: Lock[] = [
    { through: [[-20, 23.4], [-40, 20.4], [-56, 16.2], [-62, 11.4, 1]], wide: 3.2, loose: 0.4 },
    { through: [[-4, 23.6], [-20, 21], [-33, 16.8], [-44, 10.6, 0.6]], wide: 3.2, bias: 0.15, loose: 0.3 },
    { through: [[8, 23.6], [0, 21], [-10, 16.8], [-22, 10.8, 0.6]], wide: 3.1, bias: -0.1, loose: 0.3 },
    { through: [[14, 23.4], [14, 21], [9, 16.6], [-3, 9.6, 0.5]], wide: 2.5, bias: 0.1, loose: 0.3 },
    { through: [[20, 23.4], [30, 20.6], [34, 16.4], [28, 11.4, 0.5]], wide: 3, loose: 0.3 },
    { through: [[28, 23.2], [46, 20], [56, 16.2], [62, 11.4, 1]], wide: 3.2, bias: 0.1, loose: 0.3 },
  ];
  const sides = both((m) => [
    { through: [[m * 60, 21], [m * 72, 16], [m * 74, 11.4], [m * 68, 6.6, 0.8]], wide: 1.6, loose: 0.6 },
    { through: [[m * 58, 22.6], [m * 82, 18.6, 1.3], [m * 98, 14, 1.6], [m * 112, 10, 2.6]], wide: 3.1, bias: 0.1, loose: 0.5 },
  ]);
  const back = layers([[180, 184, -1.8, -3], [-158, -166, 0.8, -2.4], [156, 148, -0.6, -2], [-134, -124, 3, 1.6], [134, 124, 1.8, 1.8], [114, 118, 5.6, 1]],
    [[-114, -106, 8, 4.4], [118, 108, 6.2, 4.6], [-142, -128, 5, 4], [146, 134, 7.4, 3.8], [-170, -184, 6.8, 2.8], [168, 156, 4.2, 3.2]]);
  // A few short pieces stand up off the crown.
  const crown: Lock[] = [
    { through: [[-30, 22, 0.6], [-56, 22.8, 1.6], [-80, 20, 3.6]], wide: 2.3, deep: 0.9 },
    { through: [[40, 22, 0.6], [76, 22.4, 1.8], [100, 18.6, 3.6]], wide: 2.3, deep: 0.9 },
    { through: [[176, 22, 0.8], [160, 24.2, 1.2], [120, 24.4, 3.4]], wide: 1.8, deep: 0.9 },
    { through: [[-170, 21.6, 0.8], [-150, 22.4, 1.8], [-128, 19.4, 3.6]], wide: 2.2, deep: 0.9 },
  ];
  return [cap(s, 2, 0.5), ...[...back, ...sides, ...fringe, ...crown].map((l, i) => lock(s, l, i))];
};

/** Swept back off the brow from a side parting, the ears clear and the back brushed down to the collar: neat, one loose piece. */
export const sweptHair: HairStyle = (s) => {
  const locks: Lock[] = [
    { through: [[24, 21.6, 0.4], [4, 21.6, 2], [-28, 19, 2], [-56, 14.6, 1]], wide: 3, bias: 0.15, loose: 0.2 },
    { through: [[24, 22.6, 0.4], [-6, 23.4, 2.2], [-44, 21, 2.2], [-84, 16, 1.4]], wide: 3.2, loose: 0.2 },
    { through: [[22, 20.8, 0.4], [10, 19.8, 1.4], [-8, 17.2, 1.2], [-24, 12.4, 0.8]], wide: 2, bias: 0.1, loose: 0.3 },
    { through: [[24, 22.4, 0.4], [44, 20.8, 2], [62, 17.6, 1.4], [74, 13.6, 0.8]], wide: 2.8, loose: 0.2 },
  ];
  const sides = both((m) => [
    { through: [[m * 68, 19], [m * 76, 15], [m * 78, 11.6], [m * 75, 8.4, 0.4]], wide: 1.4, bias: -0.1 },
    { through: [[m * 60, 21.6], [m * 84, 18, 1.4], [m * 104, 13.6, 1.8], [m * 122, 9.4, 2]], wide: 3, bias: 0.1, loose: 0.3 },
  ]);
  const back = layers([[180, 178, 0, -2.4], [-156, -160, 1.2, -2], [154, 160, 1, -2], [-132, -138, 3.4, -0.6], [132, 138, 3.2, -0.6], [114, 118, 6, 0.6]],
    [[-118, -128, 7.4, 2], [118, 128, 7, 2], [-144, -152, 5.4, 1.8], [144, 154, 5.8, 1.8], [178, 186, 4.8, 1.6]], 0.4);
  const crown: Lock[] = [
    { through: [[60, 23, 0.4], [150, 23.8, 1.4], [172, 19, 2.4]], wide: 2.6 },
    { through: [[-20, 23.4, 0.6], [-100, 23.4, 1.8], [-138, 18, 2.6]], wide: 2.8, bias: 0.1 },
  ];
  return [cap(s, 3, 0.5), ...[...back, ...sides, ...crown, ...locks].map((l, i) => lock(s, l, i))];
};

/** Long, parted in the middle and tucked behind the ears, a strand loose before each, down the back in heavy clumps. */
export const longHair: HairStyle = (s) => {
  const front = both((m) => [
    { through: [[m * 1, 23.6], [m * 14, 20.8], [m * 30, 17.4], [m * 48, 13, 0.8]], wide: 2.6, bias: 0.12, loose: 0.3 },
    { through: [[m * 4, 23.6], [m * 36, 21], [m * 60, 17], [m * 78, 11.4, 1], [m * 82, 3, 1.4], [m * 74, -6, 2]], wide: 1.6, loose: 0.8 },
    { through: [[m * 20, 23.4], [m * 62, 21.4, 1.3], [m * 88, 16.6, 1.6], [m * 114, 9, 1.6], [m * 128, -1, 1], [m * 140, -9, 0.4]], wide: 3, bias: 0.1, loose: 1.4 },
  ]);
  const back = ([[-172, -17], [166, -20], [-146, -13.6], [142, -11], [-124, -7], [122, -8.6], [180, -23]] as const).map(([az, tip], i): Lock => {
    // It draws in below the neck, so it falls to a point and the shoulders show beside it.
    const inward = (share: number) => (az < 0 ? -180 + (az + 180) * share : 180 - (180 - az) * share);
    return { through: [[178, 23.4], [az, 18.6, 1.2], [az, 8, 1.8 + (i % 2)], [inward(0.8), -3, 1.4 + (i % 2) * 0.8], [inward(0.45), tip, 0.4 + (i % 2)]], wide: 3.8, deep: 1.7, belly: 0.6, bias: [0.15, -0.1, -0.2, 0.1, -0.05][i % 5]!, loose: 3 };
  });
  return [cap(s, 1, 0.5), ...[...back, ...front].map((l, i) => lock(s, l, i))];
};

/** Thin, drawn back from a high brow into a short tail. */
export const tiedHair: HairStyle = (s) => {
  const over = [-72, -48, -24, 0, 24, 48, 72].map((az, i): Lock =>
    ({ through: [[az, 19.4 - Math.abs(az) * 0.05, 0.2], [az * 1.1, 20.2 + (1 - Math.abs(az) / 72) * 3.6, 1.2 + (i % 3) * 0.6], [az < 0 ? -140 : 140, 20.6, 0.9], [180, 14.6, 0.9]], wide: 2.6, root: 0.8, bias: i % 2 ? 0.15 : -0.1 }));
  const sides = ([1, -1] as const).map((m): Lock => ({ through: [[m * 80, 17], [m * 90, 14.6], [m * 88, 10], [m * 86, 6.6, 0.3]], wide: 1.6, bias: -0.1 }));
  // Combed up from the neck into the tie.
  const nape = [-124, -150, 150, 124, 180].map((az, i): Lock =>
    ({ through: [[az, 3.4 + (180 - Math.abs(az)) * 0.03, -0.4], [az, 7.6, 0], [az * 1.01, 11.6, 0.2], [180, 14.6, 0.4]], wide: 3.2, deep: 0.8, root: 0.8, bias: i % 2 ? 0 : -0.2 }));
  const tail: Lock[] = [174, -170].map((az, i) =>
    ({ through: [[az, 15.6, 0.6], [az, 14.6, 3.4], [az, 8, 3.8], [az, 0 + i * 2, 2.4]], wide: 1.9 - i * 0.3, deep: 1.7, loose: 2 }));
  return [cap(s, 2, 0.4, 19), ...[...nape, ...over, ...sides, ...tail].map((l, i) => lock(s, l, i))];
};

/** A trimmed beard along the jaw to a short point, and a moustache over the mouth. */
export function beard(s: Skeleton, long: number): Part[] {
  const f = headFrame(s.head), hair = (l: Omit<Part, "ink" | "group" | "seam">): Part => ({ ...l, ink: "hair", group: "beard", seam: true, form: 0.7 });
  const jaw = ([1, -1] as const).map((m) => hair({
    shape: tube(ringsIn(f, [at(m * 9, 8, 1.4, 0, 0), at(m * 8.3, 5.4, 3, 1.3, 1.5), at(m * 5.4, 2.4, 6, 1.9, 1.9), at(m * 2, 0.4, 7.4, 2.2, 2), at(0, -0.6, 7.6, 1.6, 1.6)]), f.z, { sides: 10 }),
    bias: -0.1,
  }));
  return [
    ...jaw,
    hair({ shape: tube(ringsIn(f, [at(0, 3, 7, 2.6, 1.6), at(0, 0.6, 7.6, 3.1, 1.9), at(0, -long * 0.5, 7.4, 2.4, 1.6), at(0, -long, 7, 0, 0)]), f.x, { sides: 12 }),
      paint: (u, v) => (v > 0.4 && Math.abs(u - 0.27) < 0.03 ? -0.8 : 0) }),
    ...([1, -1] as const).map((m) => hair({
      shape: tube(ringsIn(f, [at(m * 0.2, 4.6, 8.4, 0.9, 0.9), at(m * 2.4, 4.4, 8.2, 1, 0.9), at(m * 4.6, 2.6, 7.2, 0, 0)]), f.z, { sides: 8 }), bias: 0.3, weight: 1.3,
    })),
  ];
}
