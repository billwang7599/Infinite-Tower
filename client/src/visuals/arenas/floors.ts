import { tone, type RampName } from "./ramps.js";
import { hash, lerpRgb, noise, rgb, smoothstep, softNoise, type Rgb } from "./paint.js";

/**
 * The arenas' floors, as colour at a spot (metres from the middle). Calm: a few big tones within one ramp, joints in
 * the surface's own shade and soft, a worn heart where fighters tread, plants and earth only near the rim, and past
 * the rim the floor melts into the ground round it, so there's no hard circle.
 */
export type FloorColor = (x: number, z: number) => Rgb;

const t = (ramp: RampName, at: number): Rgb => rgb(tone(ramp, at));
/**
 * A joint fades out over this far (m) each side of its line, with no hard core. The floor's picture has a texel every
 * few centimetres (stage.ts), so a joint must span several texels each side: a line a texel or two wide stair-steps
 * where it runs on a slant, both in the colour and in the bump the ground shader takes from the picture.
 */
export const JOINT_SOFT_M = 0.1;
export const jointShare = (d: number) => 1 - smoothstep(0, JOINT_SOFT_M, d);

/**
 * The ruins' stone, turned toward orange: wildStone is a grey beige (hue about 40-44°), and the noon sun and the tone
 * mapper's toe darken and saturate it without moving the hue, which is how a darkened yellow reads: khaki, olive. Only
 * green moves, to put the hue at `hueDeg` (where red is the most and blue the least); then it's scaled back to the same
 * luminance, so the floor is as bright as before. The quarry needs none of this: its ramp, quarryStone, is painted at
 * this hue already, so its floor and the models baked from it share one warm sandstone.
 */
export const WARM_STONE_HUE = 28;
/** The ruins: a grey stone, so its little colour is turned further for the drawn floor to read warm. */
const RUIN_STONE_HUE = 24;
export function warmed(c: Rgb, hueDeg = WARM_STONE_HUE): Rgb {
  const [r, g, b] = c;
  if (!(r >= g && g >= b) || r === b) return c;
  const ng = b + (r - b) * (hueDeg / 60);
  if (ng >= g) return c;
  const lum = (x: Rgb) => 0.2126 * x[0] ** 2.2 + 0.7152 * x[1] ** 2.2 + 0.0722 * x[2] ** 2.2;
  const out: Rgb = [r, ng, b], k = (lum(c) / lum(out)) ** (1 / 2.2);
  return [Math.min(1, r * k), Math.min(1, ng * k), Math.min(1, b * k)];
}

/** Past the ring the floor gives way to `ground` along a soft, wandering edge. */
export function rimmed(radius: number, inner: FloorColor, ground: FloorColor, seed: number): FloorColor {
  return (x, z) => {
    const r = Math.hypot(x, z), wander = (softNoise(x * 0.5, z * 0.5, seed) - 0.5) * 1.6;
    const out = smoothstep(radius + 0.2, radius + 1.6, r + wander);
    if (out >= 1) return ground(x, z);
    const c = inner(x, z);
    return out <= 0 ? c : lerpRgb(c, ground(x, z), out);
  };
}

/** Big patches of two tones of a ramp: the ground round an arena. */
export function patchy(ramp: RampName, from: number, to: number, seed: number, sizeM = 5, period = 0): FloorColor {
  return dabbed(flat(ramp, from), flat(ramp, to), dab(sizeM, 0.5, seed, period));
}

/**
 * A share, 0 or 1, of patches of `sizeM` with a brush's edge: over a hand's breadth, wandering, never a metre-wide
 * smear, which is all a soft edge is from the fight's low camera. `cover`: roughly the share of the ground covered.
 */
export function dab(sizeM: number, cover: number, seed: number, period = 0): (x: number, z: number) => number {
  const at = 0.5 + (0.5 - cover) * 0.62, soft = DAB_SOFT_M * 0.55 / sizeM;
  return (x, z) => {
    const n = noise(x / sizeM, z / sizeM, seed, period);
    // The wandering edge matters only by the edge.
    if (n < at - soft - WANDER / 2) return 0;
    if (n > at + soft + WANDER / 2) return 1;
    return smoothstep(at - soft, at + soft, n + WANDER * (noise(x / sizeM * 5, z / sizeM * 5, seed + 5, period * 5) - 0.5));
  };
}
/** How far a dab's edge fades each way (m): a few of the floor picture's texels. */
const DAB_SOFT_M = 0.1;
/** How much a finer noise shifts it. */
const WANDER = 0.16;

/** `under` with dabs of `over` on it. */
export const dabbed = (under: FloorColor, over: FloorColor, share: (x: number, z: number) => number, most = 1): FloorColor =>
  (x, z) => {
    const k = share(x, z) * most;
    return k <= 0 ? under(x, z) : lerpRgb(under(x, z), over(x, z), k);
  };
const flat = (ramp: RampName, at: number): FloorColor => { const c = t(ramp, at); return () => c; };

/** The ruins: a round plaza of dressed stone, a medallion at its heart, then rings of stones; the outer ring broken. */
export function plaza(radius: number): FloorColor {
  const ring0M = 1.4, ringM = 1.5, stoneM = 1.9, warmJoint = warmed(t("wildStone", 1.55), RUIN_STONE_HUE);
  const grass = patchy("grass", 1.35, 1.6, 31, 2), earth = t("earth", 1.55);
  return (x, z) => {
    const r = Math.hypot(x, z), a = Math.atan2(z, x);
    const worn = smoothstep(radius * 0.8, 0, r) * softNoise(x * 0.25, z * 0.25, 4);
    let ring = -1, d: number, id = 0;
    if (r < ring0M) d = Math.min(ring0M - r, Math.abs(r - 0.8));
    else {
      ring = Math.floor((r - ring0M) / ringM);
      const inRing = r - ring0M - ring * ringM, mid = ring0M + (ring + 0.5) * ringM;
      const n = Math.max(6, Math.round((2 * Math.PI * mid) / stoneM)), turn = (a / (2 * Math.PI) + 1 + hash(ring, 0, 9)) * n;
      id = Math.floor(turn);
      const along = (turn - id) * (2 * Math.PI * r / n);
      d = Math.min(inRing, ringM - inRing, along, 2 * Math.PI * r / n - along);
    }
    const h = hash(ring, id, 3), outer = r > radius - 1.4;
    if (outer && h < 0.3) {
      // A stone gone: earth, going to grass.
      return lerpRgb(earth, grass(x, z), smoothstep(0.3, 0.7, softNoise(x, z, 12)));
    }
    const stone = t("wildStone", 0.72 + 0.28 * h - 0.18 * worn + 0.08 * (softNoise(x * 0.6, z * 0.6, 8) - 0.5));
    const mossy = smoothstep(radius - 5, radius, r) * smoothstep(0.45, 0.7, softNoise(x * 0.4, z * 0.4, 2));
    const seam = lerpRgb(warmJoint, t("moss", 1.5), mossy);
    return lerpRgb(warmed(stone, RUIN_STONE_HUE), seam, jointShare(d) * (1 - 0.5 * worn));
  };
}

/** The quarry: long cut slabs in staggered rows, pale dust worn into the middle. */
export function slabs(radius: number): FloorColor {
  const rowM = 1.7, joint = t("quarryStone", 1.75), dust = t("quarryStone", 0.45);
  return (x, z) => {
    const row = Math.floor(z / rowM), inRow = z - row * rowM;
    const shift = hash(row, 0, 5) * 3, lengthM = 2.4 + hash(row, 1, 5) * 1.2;
    const along = x + shift, id = Math.floor(along / lengthM), inSlab = along - id * lengthM;
    const d = Math.min(inRow, rowM - inRow, inSlab, lengthM - inSlab), h = hash(row, id, 6);
    const r = Math.hypot(x, z), worn = smoothstep(radius * 0.9, 0, r) * softNoise(x * 0.2, z * 0.2, 7);
    const slab = t("quarryStone", 1.2 + 0.25 * h + 0.06 * (softNoise(x * 0.7, z * 0.7, 3) - 0.5));
    const dusty = lerpRgb(slab, dust, 0.35 * worn);
    return lerpRgb(dusty, joint, jointShare(d) * (1 - 0.6 * worn));
  };
}

/** The clearing: a trodden meadow, grass worn thin to earth in a few soft patches where fighters tread most. */
export function clearing(radius: number): FloorColor {
  const grass = patchy("meadow", 1.25, 1.45, 21, 4), earth = t("earth", 1.15);
  return (x, z) => {
    const r = Math.hypot(x, z);
    const worn = smoothstep(radius * 0.85, radius * 0.2, r) * smoothstep(0.42, 0.62, softNoise(x / 3.2, z / 3.2, 22));
    return lerpRgb(grass(x, z), earth, 0.75 * worn);
  };
}

/** Round pieces of the mire's floor lying wet, a puddle in each (mire/layout.ts). */
export interface WetSpot { x: number; z: number; scale: number }

/** The mire: peat in dry and damp tones, moss in islands and creeping in from the edge, black mud round each puddle. */
export function bog(radius: number, puddles: readonly WetSpot[] = []): FloorColor {
  const moss = dabbed(flat("moss", 1.3), flat("moss", 1.0), dab(1.4, 0.4, 33)), mud = t("peat", 1.7);
  const dry = dab(2.2, 0.42, 34), damp = dab(1.5, 0.3, 35), islands = dab(2.4, 0.28, 37);
  const peat = t("peat", 1.0), pale = t("peat", 0.75), dark = t("peat", 1.3);
  return (x, z) => {
    const r = Math.hypot(x, z), wander = 1.4 * (noise(x * 0.9, z * 0.9, 36) - 0.5);
    let c = lerpRgb(lerpRgb(peat, pale, dry(x, z)), dark, 0.55 * damp(x, z));
    const creep = smoothstep(radius - 2.6, radius - 2.2, r + wander * 2);
    c = lerpRgb(c, moss(x, z), Math.max(0.85 * creep, 0.6 * islands(x, z)));
    for (const p of puddles) {
      const off = Math.hypot(x - p.x, z - p.z) / p.scale + wander * 0.12;
      if (off < 1.5) c = lerpRgb(c, mud, 0.75 * smoothstep(1.42, 1.2, off));
    }
    return c;
  };
}
