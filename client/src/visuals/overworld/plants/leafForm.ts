import { seededRandom } from "@infinite-tower/shared";
import { mixRgb, RAMPS, scaleRgb, tone, type Ramp, type Rgb } from "../../regions/palette.js";
import { addBlade, addDisc, addLeaf, emptyForm, paint, vertex, type Form, type P3 } from "./form.js";
import { wild } from "./grassForm.js";

export interface BushLook { ramp: Ramp; leaves: number; leaf: number; radius: number; height: number; berries?: Rgb }
export const HEDGE_BUSH: BushLook = { ramp: RAMPS.leaves, leaves: 330, leaf: 0.1, radius: 0.42, height: 0.52 };
export const BERRY_BUSH: BushLook = { ramp: RAMPS.grass, leaves: 270, leaf: 0.085, radius: 0.34, height: 0.42, berries: scaleRgb(tone(RAMPS.clothRed, 0.4), 0.85) };

/**
 * A leafy bush: a few lobes, each covered in small folded leaves standing off it. The leaves take the light of the lobe
 * they grow on, not each its own, so the whole reads as soft round masses with real leaves at every edge; those low
 * down and deep inside are dark.
 */
export function bushForm(look: BushLook, seed: number): Form {
  const f = emptyForm(), rand = seededRandom(seed), { radius: R, height: H } = look, lobes: { at: P3; r: number }[] = [];
  lobes.push({ at: [0, H * 0.55, 0], r: H * 0.45 });
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2 + rand() * 0.8, r = H * (0.28 + rand() * 0.1);
    lobes.push({ at: [Math.cos(a) * (R - r), r * 0.85 + rand() * H * 0.12, Math.sin(a) * (R - r)], r });
  }
  // A dark heart, so no light shows through between the leaves.
  const heart = paint(wild(look.ramp, -1.1));
  for (const l of lobes) addBall(f, l.at, l.r * 0.72, heart, H);
  const area = lobes.reduce((s, l) => s + l.r * l.r, 0);
  for (const l of lobes) {
    const n = Math.round(look.leaves * l.r * l.r / area);
    for (let i = 0; i < n; i++) {
      const y = 1 - (i + 0.5) / n * 1.75, ring = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996 + rand() * 0.5;
      const out: P3 = [Math.cos(a) * ring, y, Math.sin(a) * ring], r = l.r * (0.78 + rand() * 0.24);
      const at: P3 = [l.at[0] + out[0] * r, Math.max(0.02, l.at[1] + out[1] * r), l.at[2] + out[2] * r];
      const deep = lobes.some((o) => o !== l && Math.hypot(at[0] - o.at[0], at[1] - o.at[1], at[2] - o.at[2]) < o.r * 0.75);
      if (deep) continue;
      const way: P3 = [out[0] * 0.5 + (rand() - 0.5) * 1.4, out[1] * 0.4 + (rand() - 0.35) * 1.1, out[2] * 0.5 + (rand() - 0.5) * 1.4];
      const up = Math.min(1, at[1] / H), light = -0.85 + 1.25 * up + 0.35 * out[1] + (rand() - 0.5) * 0.5, c = wild(look.ramp, light);
      const soft: P3 = [out[0] + at[0] * 0.8, out[1] + 0.45, out[2] + at[2] * 0.8], size = look.leaf * (0.75 + rand() * 0.5);
      addLeaf(f, at, way, soft, size, size * 0.62, paint(scaleRgb(c, 0.8)), paint(scaleRgb(c, 1.1)), up, 0.1 * up, 0.14, 0.45);
      if (look.berries && rand() < 0.07 && out[1] > -0.2) {
        addBall(f, [at[0] + out[0] * 0.03, at[1] + out[1] * 0.03, at[2] + out[2] * 0.03], 0.016, paint(look.berries), H);
      }
    }
  }
  return f;
}

function addBall(f: Form, at: P3, r: number, c: readonly [number, number, number, number], plantHeight: number): void {
  const first = f.positions.length / 3, rings = 3, sides = 6;
  for (let j = 0; j <= rings; j++) {
    const p = (j / rings) * Math.PI;
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2, n: P3 = [Math.sin(p) * Math.cos(a), Math.cos(p), Math.sin(p) * Math.sin(a)], y = Math.max(0, at[1] + n[1] * r);
      vertex(f, [at[0] + n[0] * r, y, at[2] + n[2] * r], n, c, [0, 0], y / plantHeight, 0.1 * (y / plantHeight));
    }
  }
  for (let j = 0; j < rings; j++) for (let i = 0; i < sides; i++) {
    const a = first + j * sides + i, b = first + j * sides + ((i + 1) % sides);
    f.indices.push(a, b, a + sides, b, b + sides, a + sides);
  }
}

/** A fern: fronds arching out of one heart, each a stem with leaflets shrinking to its tip. */
export function fernForm(seed: number, fronds = 9, pairs = 9): Form {
  const f = emptyForm(), rand = seededRandom(seed), tall = 0.4;
  for (let k = 0; k < fronds; k++) {
    const way = (k / fronds) * Math.PI * 2 + rand() * 0.45, len = 0.36 + rand() * 0.14, rise = 0.24 + rand() * 0.16, dir: P3 = [Math.cos(way), 0, Math.sin(way)];
    const across: P3 = [-dir[2], 0, dir[0]], own = (rand() - 0.5) * 0.4;
    // Up first, then over and down.
    const at = (t: number): P3 => [dir[0] * len * t, rise * Math.sin(t * 2.35) * 1.02 + 0.015, dir[2] * len * t];
    for (let p = 1; p <= pairs; p++) {
      const t = 0.16 + (p / pairs) * 0.84, o = at(t), next = at(Math.min(1.02, t + 0.05)), last = p === pairs;
      const along: P3 = [next[0] - o[0], next[1] - o[1], next[2] - o[2]], al = Math.hypot(...along) || 1;
      const size = 0.135 * Math.sin(Math.min(1, t * 1.25 + 0.1) * Math.PI * 0.86) + 0.022, up = Math.min(1, o[1] / tall), c = wild(RAMPS.pine, -0.35 + 0.9 * t + own);
      const g = mixRgb(c, wild(RAMPS.leaves, 0.4 * t), 0.4), flex = 0.16 * t * t, face: P3 = [-along[1] * dir[0] * 0.5, 1, -along[1] * dir[2] * 0.5];
      for (const side of last ? [0] : [-1, 1]) {
        const w: P3 = [across[0] * side + (along[0] / al) * 0.55, (along[1] / al) * 0.55 - 0.12, across[2] * side + (along[2] / al) * 0.55];
        addLeaf(f, o, last ? along : w, face, size, size * 0.42, paint(scaleRgb(g, 0.78)), paint(scaleRgb(g, 1.12)), up, flex, 0.1, 0.35);
      }
    }
    const stem = wild(RAMPS.pine, -0.3);
    addBlade(f, { x: 0, z: 0, way, lean: len * 0.9, height: rise * 0.98, width: 0.016, segments: 4, droop: 0.28, root: paint(scaleRgb(stem, 0.6)), tip: paint(stem), plantHeight: tall });
  }
  return f;
}

export interface MushroomLook { cap: Rgb; under: Rgb; stem: Rgb; spots?: Rgb }
/** In MUSHROOM_COLOURS' order (paint/smallArt.ts): a pale teal, a brown and a red one with spots. */
export const MUSHROOMS: readonly MushroomLook[] = [
  { cap: scaleRgb(tone(RAMPS.water, 0.7), 0.85), under: scaleRgb(tone(RAMPS.water, -0.4), 0.7), stem: scaleRgb(tone(RAMPS.plaster, 0.5), 0.78) },
  { cap: scaleRgb(tone(RAMPS.wood, 0.5), 0.85), under: scaleRgb(tone(RAMPS.wood, -0.5), 0.8), stem: scaleRgb(tone(RAMPS.plaster, 0), 0.76) },
  { cap: scaleRgb(tone(RAMPS.clothRed, 0.25), 0.9), under: scaleRgb(tone(RAMPS.plaster, -0.6), 0.75), stem: scaleRgb(tone(RAMPS.plaster, 0.5), 0.78), spots: scaleRgb(tone(RAMPS.plaster, 1), 0.8) },
];

/** A family of mushrooms in a little moss: one big, others half its size leaning in, a stray. */
export function mushroomForm(look: MushroomLook, seed: number): Form {
  const f = emptyForm(), rand = seededRandom(seed);
  const sizes = [1, 0.62 + rand() * 0.15, 0.5 + rand() * 0.15, 0.34, 0.28];
  sizes.forEach((s, i) => {
    const a = i * 2.2 + rand(), d = i === 0 ? 0 : 0.075 + i * 0.026, x = Math.cos(a) * d, z = Math.sin(a) * d;
    const high = 0.17 * s, r = 0.068 * (0.35 + 0.65 * s), tilt = i === 0 ? 0.08 : 0.25, axis: P3 = [Math.cos(a) * tilt, 1, Math.sin(a) * tilt];
    lathe(f, [x, 0, z], axis, [[r * 0.34, 0], [r * 0.24, high * 0.5], [r * 0.26, high]], 6, look.stem, scaleRgb(look.stem, 1.05), 0.2);
    lathe(f, [x, 0, z], axis, [[r * 0.26, high * 0.98], [r * 0.97, high - r * 0.12]], 9, scaleRgb(look.under, 0.7), look.under, -0.8);
    lathe(f, [x, 0, z], axis, [[r, high - r * 0.12], [r * 0.93, high + r * 0.22], [r * 0.62, high + r * 0.52], [r * 0.04, high + r * 0.66]], 9, scaleRgb(look.cap, 0.8), scaleRgb(look.cap, 1.1), 0.75);
    if (look.spots && i < 3) {
      for (let k = 0; k < 6; k++) {
        const w = k * 2.39996, out = r * (0.22 + 0.11 * k), y = high + r * (0.68 - 0.62 * (out / r) ** 2.2);
        addDisc(f, [x + Math.cos(w) * out + axis[0] * high, y + 0.003, z + Math.sin(w) * out + axis[2] * high], [Math.cos(w) * out / r, 0.9, Math.sin(w) * out / r], r * 0.11, 5, paint(look.spots), paint(look.spots), 0.9, 0, 0.002);
      }
    }
  });
  for (let i = 0; i < 12; i++) {
    const way = i * 2.39996, r = 0.1 + rand() * 0.1, moss = wild(RAMPS.pine, rand() * 0.5);
    addBlade(f, { x: Math.cos(way) * r, z: Math.sin(way) * r, way, lean: 0.03, height: 0.03 + rand() * 0.05, width: 0.018, segments: 2, root: paint(scaleRgb(moss, 0.6)), tip: paint(moss), plantHeight: 0.2 });
  }
  return f;
}

/** Rings `[radius, height]` round a middle leaning along `axis`, joined; still in the wind. */
function lathe(f: Form, at: P3, axis: P3, rings: readonly (readonly [number, number])[], sides: number, low: Rgb, high: Rgb, rise: number): void {
  const first = f.positions.length / 3;
  rings.forEach(([r, y], j) => {
    const t = j / (rings.length - 1), c = mixRgb(low, high, t);
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a);
      vertex(f, [at[0] + axis[0] * y + dx * r, at[1] + y, at[2] + axis[2] * y + dz * r], [dx, rise * (0.3 + t), dz], paint(c), [0, 0], Math.min(1, y / 0.2), 0);
    }
  });
  for (let j = 0; j + 1 < rings.length; j++) for (let i = 0; i < sides; i++) {
    const a = first + j * sides + i, b = first + j * sides + ((i + 1) % sides);
    f.indices.push(a, b, a + sides, b, b + sides, a + sides);
  }
}
