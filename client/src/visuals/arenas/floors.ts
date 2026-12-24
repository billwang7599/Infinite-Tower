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
const RUIN_STONE_HUE = 12;
export function warmed(c: Rgb, hueDeg = WARM_STONE_HUE): Rgb {
  const [r, g, b] = c;
  if (!(r >= g && g >= b) || r === b) return c;
  const ng = b + (r - b) * (hueDeg / 60);
  if (ng >= g) return c;
  const lum = (x: Rgb) => 0.2126 * x[0] ** 2.2 + 0.7152 * x[1] ** 2.2 + 0.0722 * x[2] ** 2.2;
  const out: Rgb = [r, ng, b], k = (lum(c) / lum(out)) ** (1 / 2.2);
  return [Math.min(1, r * k), Math.min(1, ng * k), Math.min(1, b * k)];
}

/** `c` with `share` of its colour taken out: its hue and brightness stay, so a warm stone goes creamier, not khaki. */
export function greyed([r, g, b]: Rgb, share: number): Rgb {
  const grey = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return [lerp(r, grey, share), lerp(g, grey, share), lerp(b, grey, share)];
}
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
/**
 * The sun and the grade put most of a floor's colour in: painted as warm as the stone round it, a floor in the noon sun
 * drew orange. So much of its paint's colour goes. The quarry keeps more: its warmth sets the Warden's slate apart.
 */
const RUIN_GREY = 0.5, QUARRY_GREY = 0.1;
/** The ruins' stone at a tone of its ramp, as its floor is painted. */
const ruinStone = (c: Rgb, hueDeg = RUIN_STONE_HUE) => greyed(warmed(c, hueDeg), RUIN_GREY);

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

/** The plaza's middle: an eight-pointed star of pale stone in a darker round. */
const STAR = { reachM: 2.5, waistM: 1.25, roundM: 2.9 };
/** The band of darker cut stone round the plaza, metres in from its edge. */
const BAND = { fromM: 3.4, toM: 2.7 };

/**
 * The ruins: a round plaza of broad dressed stones in few rings, warm and cool ones side by side, a star at its heart
 * and a darker band near its rim; moss and blown earth creep in from the edge, where stones have gone.
 */
export function plaza(radius: number): FloorColor {
  const ringM = 2.3, stoneM = 2.7, joint = ruinStone(t("wildStone", 1.35));
  const grass = patchy("grass", 1.35, 1.6, 31, 2), earth = t("earth", 1.3), moss = t("moss", 0.75), cool = ruinStone(t("wildStone", 0.9), 34);
  const mossy = dab(1.7, 0.42, 61), dusty = dab(2.6, 0.36, 62), gone = dab(1.1, 0.5, 63);
  const pale = ruinStone(t("wildStone", 0.5)), dark = ruinStone(t("wildStone", 1.08));
  return (x, z) => {
    const r = Math.hypot(x, z), a = Math.atan2(z, x);
    if (r < STAR.roundM) {
      const turn = Math.abs((((a / (2 * Math.PI)) * 8 + 8.5) % 1) - 0.5) * 2;
      const edge = STAR.waistM + (STAR.reachM - STAR.waistM) * (1 - turn) ** 1.6;
      const c = lerpRgb(dark, pale, smoothstep(0.07, -0.07, r - edge));
      return lerpRgb(c, joint, 0.8 * jointShare(STAR.roundM - r));
    }
    const ring = Math.floor((r - STAR.roundM) / ringM), inRing = r - STAR.roundM - ring * ringM;
    const mid = STAR.roundM + (ring + 0.5) * ringM, n = Math.max(6, Math.round((2 * Math.PI * mid) / stoneM));
    const turn = (a / (2 * Math.PI) + 1 + hash(ring, 0, 9)) * n, id = Math.floor(turn);
    const wide = 2 * Math.PI * r / n, along = (turn - id) * wide, d = Math.min(inRing, ringM - inRing, along, wide - along);
    const h = hash(ring, id, 3), edge = smoothstep(radius - 6, radius - 0.5, r);
    if (r > radius - 1.5 && h < 0.3) return lerpRgb(earth, grass(x, z), gone(x, z));
    let c = t("wildStone", 0.72 + 0.26 * h + 0.06 * (softNoise(x * 0.6, z * 0.6, 8) - 0.5));
    // One stone in three was cut from a greyer bed.
    c = hash(ring, id, 4) < 0.3 ? lerpRgb(ruinStone(c), cool, 0.4) : ruinStone(c);
    const inBand = smoothstep(0, 0.1, r - (radius - BAND.fromM)) * smoothstep(0, 0.1, radius - BAND.toM - r);
    c = lerpRgb(c, dark, 0.6 * inBand);
    c = lerpRgb(c, joint, 0.75 * jointShare(d));
    if (edge <= 0) return c;
    c = lerpRgb(c, earth, 0.4 * edge * dusty(x, z));
    return lerpRgb(c, moss, 0.65 * edge * mossy(x, z));
  };
}

/** The quarry: long cut slabs in staggered rows, some from a rosier bed, drifts of pale dust blown over them. */
export function slabs(radius: number): FloorColor {
  const rowM = 2.1, joint = t("quarryStone", 1.6), dust = t("quarryStone", 0.5), rosy = t("earth", 0.75);
  const drifts = dab(3.4, 0.4, 71), grit = dab(1.3, 0.34, 72);
  return (x, z) => {
    const row = Math.floor(z / rowM), inRow = z - row * rowM;
    const shift = hash(row, 0, 5) * 3, lengthM = 3 + hash(row, 1, 5) * 1.4;
    const along = x + shift, id = Math.floor(along / lengthM), inSlab = along - id * lengthM;
    const d = Math.min(inRow, rowM - inRow, inSlab, lengthM - inSlab), h = hash(row, id, 6);
    let c = t("quarryStone", 1.12 + 0.28 * h + 0.06 * (softNoise(x * 0.7, z * 0.7, 3) - 0.5));
    if (hash(row, id, 7) < 0.4) c = lerpRgb(c, rosy, 0.45);
    c = lerpRgb(c, joint, 0.85 * jointShare(d));
    c = lerpRgb(c, dust, 0.32 * drifts(x, z));
    return greyed(lerpRgb(c, joint, 0.4 * smoothstep(radius - 4, radius, Math.hypot(x, z)) * grit(x, z)), QUARRY_GREY);
  };
}

/** The clearing: a trodden meadow in two greens, brushed on, worn to bare earth where fighters tread most. */
export function clearing(radius: number): FloorColor {
  const light = dab(2.6, 0.45, 21), fleck = dab(0.55, 0.22, 24), bare = dab(3.1, 0.52, 22), pale = dab(0.8, 0.3, 25);
  const deep = t("meadow", 1.42), green = t("meadow", 1.24), dark = t("meadow", 1.6), earth = t("earth", 1.15), dry = t("earth", 0.9);
  return (x, z) => {
    let c = lerpRgb(deep, green, light(x, z));
    c = lerpRgb(c, dark, 0.45 * fleck(x, z));
    const worn = smoothstep(radius * 0.85, radius * 0.45, Math.hypot(x, z)) * bare(x, z);
    return worn <= 0 ? c : lerpRgb(c, lerpRgb(earth, dry, 0.5 * pale(x, z)), 0.8 * worn);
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
