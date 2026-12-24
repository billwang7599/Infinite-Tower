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
const SHINE = { from: 14.8, to: 18.4 };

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
      const y = heightAt(v) + wave, middleOn = Math.abs(Math.sin(u * 2 * Math.PI)) > 0.62;
      // A clump's shine narrows to a point at its foot, so the band round the head is teeth, never a stripe.
      const deepIn = (y - SHINE.from) / (SHINE.to - SHINE.from), on = Math.abs(Math.cos(u * 2 * Math.PI) + 0.2);
      const shine = middleOn && deepIn > 0 && deepIn < 1 && on < 0.25 + 0.55 * deepIn ? 1 : 0;
      // Darker into the root and under the tips' edge.
      return shine + (v < 0.12 ? -0.35 : 0) - (v > 0.86 ? 0.5 : 0);
    },
  };
}

/** The close cap under the locks: all round above the hairline, only behind the ears below it, down to `nape`. */
export function cap(s: Skeleton, nape: number, off = 1): Part {
  const up = SKULL.up + off, ring = (y: number, w: number, front: number, back: number, arc?: Ring["arc"]) =>
    at(0, y, -0.4, w, front, back, arc);
  const round = (y: number) => Math.sqrt(Math.max(0, 1 - ((y - SKULL.y) / up) ** 2));
  const behind = [0.53, 0.97] as const, whole = [0.25, 1.25] as const;
  const rings = [
    ring(nape, 5.6, 5, 6, behind), ring(nape + 3.4, 8, 7, 8.4, behind), ring(9, SKULL.x + off, 9, 9.6, behind),
    ring(13, SKULL.x + off, SKULL.z + off, SKULL.z + off + 0.6, behind),
    ring(16.4, (SKULL.x + off) * round(16.4), (SKULL.z + off) * round(16.4), (SKULL.z + off + 0.8) * round(16.4), [0.42, 1.08]),
    ring(17.4, (SKULL.x + off) * round(17.4), (SKULL.z + off) * round(17.4), (SKULL.z + off + 0.8) * round(17.4), whole),
    ring(20, (SKULL.x + off) * round(20), (SKULL.z + off) * round(20), (SKULL.z + off + 0.6) * round(20), whole),
    ring(22.3, (SKULL.x + off) * round(22.3), (SKULL.z + off) * round(22.3), (SKULL.z + off) * round(22.3), whole),
    ring(SKULL.y + up, 0, 0, 0, whole),
  ];
  return { shape: tube(ringsIn(headFrame(s.head), rings), s.head.x, { sides: 28, smooth: 2 }), ink: "hair", group: "hair", form: 0.8, bias: -0.35 };
}

export type HairStyle = (s: Skeleton) => Part[];

/** Short and a little wild: a parted fringe, long pieces before the ears, and a layered back that flicks at the nape. */
export const shortHair: HairStyle = (s) => {
  const fringe: Lock[] = [
    { through: [[-18, 23.4], [-36, 20.4], [-52, 16], [-62, 8.6, 0.6]], wide: 3.4, loose: 0.4 },
    { through: [[-4, 23.6], [-18, 21], [-31, 16.6], [-41, 9.8, 0.4]], wide: 3.3, bias: 0.15, loose: 0.3 },
    { through: [[8, 23.6], [0, 21], [-9, 16.8], [-19, 9.4, 0.5]], wide: 3.2, bias: -0.1, loose: 0.3 },
    { through: [[16, 23.4], [18, 21], [15, 17], [6, 11.6, 0.3]], wide: 2.7, bias: 0.1, loose: 0.3 },
    { through: [[20, 23.4], [32, 20.6], [38, 16.4], [36, 10, 0.4]], wide: 3.2, loose: 0.3 },
    { through: [[28, 23.2], [46, 20], [57, 15.6], [64, 8.6, 0.6]], wide: 3.3, bias: 0.1, loose: 0.3 },
  ];
  const sides: Lock[] = ([1, -1] as const).flatMap((m) => [
    { through: [[m * 50, 22.4], [m * 72, 18], [m * 82, 12], [m * 78, 5.4]] as Spot[], wide: 2.3, loose: 0.6 },
    { through: [[m * 74, 22.4], [m * 106, 17.6], [m * 120, 12.4], [m * 126, 6, 1.6]] as Spot[], wide: 3.6, bias: -0.1, loose: 0.5 },
  ]);
  const nape: Spot[][] = [
    [[180, 23.4], [178, 17], [180, 8], [172, -1.6, -1]], [[-160, 23], [-160, 17], [-160, 8], [-150, 0.2, 0.4]],
    [[160, 23], [160, 17], [160, 8], [166, -0.6, -0.4]], [[-138, 23], [-140, 17], [-138, 9], [-124, 2.2, 2.4]],
    [[138, 23], [140, 17], [138, 9], [126, 1.4, 2]], [[-112, 23], [-118, 17], [-120, 10], [-112, 5, 3]],
    [[112, 23], [118, 17], [120, 10], [112, 4.4, 2.8]],
  ];
  const back = nape.map((through, i): Lock => ({ through, wide: i < 3 ? 3.5 : 3.7, bias: [0.1, -0.1, 0, 0.05, -0.05][i % 5]!, loose: 1 }));
  // A few short pieces stand up off the crown.
  const crown: Lock[] = [
    { through: [[-30, 22, 0.6], [-56, 22.8, 1.6], [-80, 20, 3.8]], wide: 2.3, deep: 0.9 },
    { through: [[40, 22, 0.6], [76, 22.4, 1.8], [100, 18.6, 3.8]], wide: 2.3, deep: 0.9 },
    { through: [[170, 22.4, 0.6], [165, 24.4, 1.4], [150, 24.2, 4.6]], wide: 1.9, deep: 0.9 },
    { through: [[-140, 21.4, 0.6], [-140, 21.6, 1.8], [-134, 18.6, 3.8]], wide: 2.3, deep: 0.9 },
  ];
  return [
    cap(s, 1.2, 0.5), ...[...back, ...sides, ...fringe, ...crown].map((l, i) => lock(s, l, i))];
};

/** Swept back off the brow from a side parting, short at the neck: neat, with one loose piece. */
export const sweptHair: HairStyle = (s) => {
  const locks: Lock[] = [
    { through: [[24, 21.6, 0.4], [4, 21.4, 1.6], [-26, 18.6, 1.6], [-52, 13.4, 0.8]], wide: 3, bias: 0.15, loose: 0.2 },
    { through: [[24, 22.6, 0.4], [-4, 23, 1.8], [-40, 20.6, 1.8], [-76, 15.6, 1.2]], wide: 3.2, loose: 0.2 },
    { through: [[22, 20.8, 0.4], [10, 19.6, 1.2], [-6, 17.4, 0.8], [-20, 12.8, 0.4]], wide: 1.9, bias: 0.1, loose: 0.3 },
    { through: [[24, 22.4, 0.4], [44, 20.6, 1.6], [64, 16.8, 1.2], [78, 12.4, 0.6]], wide: 3, loose: 0.2 },
  ];
  const sides = ([1, -1] as const).flatMap((m): Lock[] => [
    { through: [[m * 66, 20.6], [m * 80, 16.6], [m * 84, 12], [m * 82, 8]], wide: 2.1, bias: -0.1 },
    { through: [[m * 78, 21.6], [m * 108, 17], [m * 128, 12], [m * 136, 5.6, 0.8]], wide: 3.4 },
  ]);
  const back: Lock[] = [180, -158, 158].map((az, i) =>
    ({ through: [[az, 23.4], [az, 17.4], [az, 9], [az * 0.98, 2 + (i % 2), 0.4]], wide: 3.4, bias: i * 0.07, loose: 0.4 }));
  const crown: Lock[] = [
    { through: [[60, 23, 0.4], [150, 23.6, 1], [178, 19.6, 1.6]], wide: 2.6 },
    { through: [[-20, 23.4, 0.6], [-100, 23.2, 1.4], [-138, 18.4, 1.8]], wide: 2.8, bias: 0.1 },
  ];
  return [cap(s, 3, 0.5), ...[...back, ...sides, ...crown, ...locks].map((l, i) => lock(s, l, i))];
};

/** Long, parted in the middle, over the shoulders in front and down the back in heavy clumps. */
export const longHair: HairStyle = (s) => {
  const front = ([1, -1] as const).flatMap((m): Lock[] => [
    { through: [[m * 1, 23.6], [m * 12, 20.6], [m * 25, 16.6], [m * 40, 11.6, 0.4]], wide: 2.6, bias: 0.12, loose: 0.3 },
    { through: [[m * 4, 23.6], [m * 32, 20.8], [m * 52, 16], [m * 66, 7.4, 0.6]], wide: 2.8, loose: 0.4 },
    { through: [[m * 30, 23.2], [m * 66, 20.4], [m * 86, 14.6], [m * 86, 5, 1], [m * 76, -5, 1.4], [m * 66, -13, 1]], wide: 2.3, bias: 0.05, loose: 1.2 },
    { through: [[m * 60, 23], [m * 100, 19.4], [m * 108, 12], [m * 106, 2, 1.2], [m * 100, -10, 1.6]], wide: 3.2, bias: -0.12, loose: 1.6 },
  ]);
  const back = [-168, 168, -140, 140, -118, 118, 180].map((az, i): Lock =>
    ({ through: [[az, 23.4], [az, 17.4], [az, 8, 1.2], [az, -4, 1.6], [az * 0.99, -17 + Math.abs(180 - Math.abs(az)) * 0.1, 0.6]], wide: 3.9, deep: 1.5, bias: [0.1, 0, -0.1, 0.05, -0.05][i % 5]!, loose: 3 }));
  return [cap(s, 1, 0.5), ...[...back, ...front].map((l, i) => lock(s, l, i))];
};

/** Thin, drawn back from a high brow into a short tail. */
export const tiedHair: HairStyle = (s) => {
  const over = [-72, -48, -24, 0, 24, 48, 72].map((az, i): Lock =>
    ({ through: [[az, 17.2 - Math.abs(az) * 0.025, 0.2], [az * 1.1, 20 + (1 - Math.abs(az) / 72) * 3, 0.7], [az < 0 ? -140 : 140, 20.6, 0.9], [180, 14.6, 0.9]], wide: 2.6, root: 0.8, bias: i % 2 ? 0.15 : -0.1 }));
  const sides = ([1, -1] as const).map((m): Lock => ({ through: [[m * 80, 17], [m * 90, 14.6], [m * 88, 10], [m * 86, 6.6, 0.3]], wide: 1.6, bias: -0.1 }));
  // Combed up from the neck into the tie.
  const nape = [-124, -150, 150, 124, 180].map((az, i): Lock =>
    ({ through: [[az, 3.4 + (180 - Math.abs(az)) * 0.03, -0.4], [az, 7.6, 0], [az * 1.01, 11.6, 0.2], [180, 14.6, 0.4]], wide: 3.2, deep: 0.8, root: 0.8, bias: i % 2 ? 0 : -0.2 }));
  const tail: Lock[] = [174, -170].map((az, i) =>
    ({ through: [[az, 15.6, 0.6], [az, 14.6, 3.4], [az, 8, 3.8], [az, 0 + i * 2, 2.4]], wide: 1.9 - i * 0.3, deep: 1.7, loose: 2 }));
  return [cap(s, 2, 0.4), ...[...nape, ...over, ...sides, ...tail].map((l, i) => lock(s, l, i))];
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
