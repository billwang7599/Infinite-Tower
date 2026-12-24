/**
 * Turns posed shapes into pixel art. Shapes are drawn finely, then each pixel of the sprite takes the one part that
 * covers most of it and one tone of that part's ramp: flat clusters, never blends. Lines come after: a dark line of its
 * own colour round the figure, a deep one where one part passes in front of another, and lone pixels tidied away.
 */
import type { Shape } from "./shape.js";
import { unit, type V3 } from "./space.js";

/** Tones of a ramp, darkest first (gfx/look/palette.ts). */
export const OUTLINE = 0, DEEP = 1, SHADOW = 2, BASE = 3, LIGHT = 4, SHINE = 5;

export interface Part {
  shape: Shape;
  /** The ramp it's coloured from. */
  ink: string;
  /** Lighter or darker all over, in tones. */
  bias?: number;
  /** Lighter or darker by where it is on the shape (u round it, v along it), in tones. */
  paint?: (u: number, v: number) => number;
  /** Parts of one group meet without a line between them. */
  group?: string;
  /** How much its form shades it: 1 as cloth, less for flat things, more for metal. */
  form?: number;
  /** Counts for more in a pixel it shares, so thin things keep their shape. */
  weight?: number;
  /** Drawn this much nearer than it is, so what lies on something shows over it. */
  lift?: number;
  /** Lies in locks or plates: its edge over its own group shows as a soft seam. */
  seam?: boolean;
  /** Never lighter than this tone. */
  most?: number;
}

/** A small hand-drawn grid laid on the picture where one part shows: a face on its skin. */
export interface Stamp {
  /** The pixel its middle column and top row go at. */
  at: readonly [x: number, y: number];
  rows: readonly string[];
  inks: Readonly<Record<string, readonly [ink: string, tone: number]>>;
  /** Only over pixels of these inks; anywhere if left out. */
  over?: readonly string[];
}

export interface Picture {
  width: number;
  height: number;
  /** Which of `inks` each pixel is, plus one; 0 empty. */
  ink: Uint8Array;
  tone: Uint8Array;
  inks: string[];
  /** The way each pixel faces on the screen, right and up, -127 to 127: which side of a light it's on. */
  facing: Int8Array;
}

export interface View {
  width: number;
  height: number;
  /** The pixel the ground point between the feet is drawn at. */
  origin: readonly [x: number, y: number];
  /** Turned this far from facing us toward the screen's right. */
  yawRad: number;
  /** Drawn this many times bigger than measured, on the same size of pixels. */
  size?: number;
}

/** We look a little down on people. */
const PITCH = 0.2;
const FINE = 4;
/** The painter's light, from up and to the left and in front, in the picture's space (right, up, toward us). */
const LIGHT_WAY = unit([-0.45, 0.75, 0.55]);
/** Where light falls to the next tone down: shine and light above the first two, shadow and deep below the others. */
const STEPS = [1.25, 0.88, 0.2, -0.38] as const;
/** This far behind its neighbour (in pixels), a part takes a line where they meet. */
const APART = 1.6;
/** And this far is enough for a seam between locks of hair or plates. */
const SEAM = 0.3;

const [COS, SIN] = [Math.cos(PITCH), Math.sin(PITCH)];

/** Where a point is drawn: right and down in pixels from the picture's corner, and how near it is. */
export function onPicture(p: V3, view: View): V3 {
  const [c, s] = [Math.cos(view.yawRad), Math.sin(view.yawRad)];
  const size = view.size ?? 1, right = (p[0] * c + p[2] * s) * size, near = (p[2] * c - p[0] * s) * size, up = p[1] * size;
  return [view.origin[0] + right, view.origin[1] - (up * COS - near * SIN), near * COS + up * SIN];
}

interface Fine { part: Int16Array; near: Float32Array; tone: Float32Array; right: Float32Array; up: Float32Array }

function drawFine(parts: readonly Part[], view: View): Fine {
  const w = view.width * FINE, h = view.height * FINE, size = w * h;
  const part = new Int16Array(size).fill(-1), near = new Float32Array(size).fill(-1e9), tone = new Float32Array(size);
  const right = new Float32Array(size), up = new Float32Array(size), us = new Float32Array(size), vs = new Float32Array(size);
  const [c, s] = [Math.cos(view.yawRad), Math.sin(view.yawRad)], [originX, originY] = view.origin, scale = view.size ?? 1;
  parts.forEach(({ shape, lift = 0 }, index) => {
    const { points, normals, uvs, triangles } = shape, count = points.length / 3;
    const xs = new Float32Array(count), ys = new Float32Array(count), zs = new Float32Array(count);
    const nx = new Float32Array(count), ny = new Float32Array(count);
    // As onPicture and toView, written out: this runs for every point of every drawing.
    for (let i = 0, j = 0; i < count; i++, j += 3) {
      const x = points[j]! * scale, y = points[j + 1]! * scale, z = points[j + 2]! * scale, ahead = z * c - x * s;
      xs[i] = (originX + x * c + z * s) * FINE;
      ys[i] = (originY - (y * COS - ahead * SIN)) * FINE;
      zs[i] = ahead * COS + y * SIN + lift;
      const p = normals[j]!, q = normals[j + 1]!, o = normals[j + 2]!, to = o * c - p * s;
      nx[i] = p * c + o * s;
      ny[i] = q * COS - to * SIN;
      // Seen from behind, an open shell (a cape's inside) turns its face to us.
      if (to * COS + q * SIN < -0.35) nx[i] = -nx[i]!, ny[i] = -ny[i]!;
    }
    for (let t = 0; t < triangles.length; t += 3) {
      const i = triangles[t]!, j = triangles[t + 1]!, k = triangles[t + 2]!;
      const ax = xs[i]!, ay = ys[i]!, bx = xs[j]!, by = ys[j]!, cx = xs[k]!, cy = ys[k]!;
      const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
      if (Math.abs(area) < 1e-6) continue;
      const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))), x1 = Math.min(w - 1, Math.ceil(Math.max(ax, bx, cx)));
      const y0 = Math.max(0, Math.floor(Math.min(ay, by, cy))), y1 = Math.min(h - 1, Math.ceil(Math.max(ay, by, cy)));
      const bStep = (cy - ay) / area, cStep = -(by - ay) / area;
      for (let y = y0; y <= y1; y++) {
        const dx = x0 + 0.5 - ax, dy = y + 0.5 - ay;
        let kb = (dx * (cy - ay) - (cx - ax) * dy) / area, kc = ((bx - ax) * dy - dx * (by - ay)) / area;
        for (let x = x0, at = y * w + x0; x <= x1; x++, at++, kb += bStep, kc += cStep) {
          const ka = 1 - kb - kc;
          if (ka < 0 || kb < 0 || kc < 0) continue;
          const z = zs[i]! * ka + zs[j]! * kb + zs[k]! * kc;
          if (z <= near[at]!) continue;
          near[at] = z;
          part[at] = index;
          right[at] = nx[i]! * ka + nx[j]! * kb + nx[k]! * kc;
          up[at] = ny[i]! * ka + ny[j]! * kb + ny[k]! * kc;
          us[at] = uvs[i * 2]! * ka + uvs[j * 2]! * kb + uvs[k * 2]! * kc;
          vs[at] = uvs[i * 2 + 1]! * ka + uvs[j * 2 + 1]! * kb + uvs[k * 2 + 1]! * kc;
        }
      }
    }
  });
  for (let at = 0; at < size; at++) {
    if (part[at]! < 0) continue;
    const { form = 1, bias = 0, paint } = parts[part[at]!]!, x = right[at]!, y = up[at]!;
    const lit = x * LIGHT_WAY[0] + y * LIGHT_WAY[1] + Math.sqrt(Math.max(0, 1 - x * x - y * y)) * LIGHT_WAY[2];
    tone[at] = toneOf(0.62 + (lit - 0.62) * form) + bias + (paint ? paint(us[at]!, vs[at]!) : 0);
  }
  return { part, near, tone, right, up };
}

/** The light on a surface as a place on its ramp, in tones; whole numbers where one gives way to the next. */
function toneOf(lit: number): number {
  const [shine, light, shadow, deep] = STEPS;
  if (lit >= light) return LIGHT + (lit - light) / (shine - light);
  if (lit >= shadow) return BASE + (lit - shadow) / (light - shadow);
  return SHADOW + (lit - deep) / (shadow - deep);
}

const NEXT = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

export function render(parts: readonly Part[], view: View, stamps: readonly Stamp[] = []): Picture {
  const { width: w, height: h } = view, fine = drawFine(parts, view);
  const inks: string[] = [], inkOf = (name: string) => {
    let i = inks.indexOf(name);
    if (i < 0) i = inks.push(name) - 1;
    return i + 1;
  };
  const part = new Int16Array(w * h).fill(-1), near = new Float32Array(w * h).fill(-1e9);
  const ink = new Uint8Array(w * h), tone = new Uint8Array(w * h), facing = new Int8Array(w * h * 2);
  const votes = new Map<number, { n: number; tone: number; near: number; right: number; up: number }>();
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    votes.clear();
    let covered = 0;
    for (let j = 0; j < FINE; j++) for (let i = 0; i < FINE; i++) {
      const at = (y * FINE + j) * w * FINE + x * FINE + i, p = fine.part[at]!;
      if (p < 0) continue;
      const weight = parts[p]!.weight ?? 1, vote = votes.get(p) ?? { n: 0, tone: 0, near: 0, right: 0, up: 0 };
      covered += weight;
      vote.n += weight;
      vote.tone += fine.tone[at]! * weight;
      vote.near += fine.near[at]! * weight;
      vote.right += fine.right[at]! * weight;
      vote.up += fine.up[at]! * weight;
      votes.set(p, vote);
    }
    if (covered < (FINE * FINE) / 2) continue;
    let best = -1, most = 0;
    for (const [p, { n }] of votes) if (n > most) [best, most] = [p, n];
    const at = y * w + x, vote = votes.get(best)!, chosen = parts[best]!;
    part[at] = best;
    near[at] = vote.near / vote.n;
    ink[at] = inkOf(chosen.ink);
    tone[at] = Math.max(DEEP, Math.min(chosen.most ?? SHINE, Math.floor(vote.tone / vote.n)));
    // What's drawn flat takes the light flat too: a face is lit or in shade whole, never split down the nose.
    const turned = Math.min(1, chosen.form ?? 1) * 127;
    facing[at * 2] = Math.round((vote.right / vote.n) * turned);
    facing[at * 2 + 1] = Math.round((vote.up / vote.n) * turned);
  }
  trimFoot(w, h, part, ink);
  tidy(w, h, part, tone);
  innerLines(w, h, parts, part, near, tone);
  for (const s of stamps) stamp(s, w, h, ink, tone, inks, inkOf);
  outerLine(w, h, ink, tone, facing);
  return { width: w, height: h, ink, tone, inks, facing };
}

/** A lone pixel hanging under the lowest row (a toe's very tip) reads as dirt under the feet: it goes. */
function trimFoot(w: number, h: number, part: Int16Array, ink: Uint8Array): void {
  for (let y = h - 1; y > 0; y--) {
    const row = Array.from({ length: w }, (_, x) => y * w + x).filter((at) => part[at]! >= 0);
    if (row.length === 0) continue;
    if (row.length > 2) return;
    for (const at of row) part[at] = -1, ink[at] = 0;
  }
}

/** A pixel alone in its tone takes the tone most of its part's pixels round it have, so tones make clean clusters. */
function tidy(w: number, h: number, part: Int16Array, tone: Uint8Array): void {
  for (let pass = 0; pass < 3; pass++) {
    const was = tone.slice();
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const at = y * w + x;
      if (part[at]! < 0) continue;
      const count = [0, 0, 0, 0, 0, 0];
      let same = 0, all = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if ((dx === 0 && dy === 0) || x + dx < 0 || x + dx >= w || y + dy < 0 || y + dy >= h) continue;
        const next = at + dy * w + dx;
        if (part[next] !== part[at]) continue;
        all++;
        count[was[next]!]!++;
        if (was[next] === was[at]) same += dx === 0 || dy === 0 ? 2 : 1;
      }
      if (all < 3 || same >= 2) continue;
      tone[at] = count.indexOf(Math.max(...count));
    }
  }
}

/** Where a part passes behind another, its pixels along the edge go deep: a line in its own colour. */
function innerLines(
  w: number, h: number, parts: readonly Part[], part: Int16Array, near: Float32Array, tone: Uint8Array,
): void {
  const was = tone.slice();
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const at = y * w + x, mine = part[at]!;
    if (mine < 0) continue;
    let line = 0;
    for (const [dx, dy] of NEXT) {
      if (x + dx < 0 || x + dx >= w || y + dy < 0 || y + dy >= h) continue;
      const next = at + dy * w + dx, other = part[next]!;
      if (other < 0 || other === mine) continue;
      const gap = near[next]! - near[at]!, group = parts[mine]!.group;
      if (gap <= 0) continue;
      if (group && group === parts[other]!.group && gap < APART * 3) {
        if (parts[mine]!.seam && gap > SEAM) line = Math.max(line, 1);
        continue;
      }
      // Just over it: a shade. Well over it: a line. On skin, a soft warm shade unless it's skin over skin.
      const soft = parts[mine]!.ink === "skin" && parts[other]!.ink !== "skin";
      line = Math.max(line, gap <= APART ? 1 : soft ? 1.5 : 2);
    }
    if (line === 2) tone[at] = DEEP;
    else if (line === 1.5) tone[at] = Math.min(was[at]!, SHADOW);
    else if (line === 1) tone[at] = Math.max(DEEP, was[at]! - 1);
  }
}

function stamp(
  s: Stamp, w: number, h: number, ink: Uint8Array, tone: Uint8Array, inks: string[], inkOf: (name: string) => number,
): void {
  const over = s.over?.map((name) => inks.indexOf(name) + 1);
  s.rows.forEach((row, j) => [...row].forEach((letter, i) => {
    const paint = s.inks[letter], x = s.at[0] + i - (row.length >> 1), y = s.at[1] + j;
    if (!paint || x < 0 || x >= w || y < 0 || y >= h) return;
    const at = y * w + x;
    if (over && !over.includes(ink[at]!)) return;
    ink[at] = inkOf(paint[0]);
    tone[at] = paint[1];
  }));
}

/** The figure's outline: the empty pixels right beside it, in the darkest tone of what they're beside. */
function outerLine(w: number, h: number, ink: Uint8Array, tone: Uint8Array, facing: Int8Array): void {
  const was = ink.slice();
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const at = y * w + x;
    if (was[at] !== 0) continue;
    for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1]] as const) {
      if (x + dx < 0 || x + dx >= w || y + dy < 0 || y + dy >= h) continue;
      const next = at + dy * w + dx;
      if (was[next] === 0) continue;
      ink[at] = was[next]!;
      tone[at] = OUTLINE;
      facing[at * 2] = facing[next * 2]!;
      facing[at * 2 + 1] = facing[next * 2 + 1]!;
      break;
    }
  }
}
