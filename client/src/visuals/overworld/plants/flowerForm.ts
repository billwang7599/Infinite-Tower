import { seededRandom } from "@infinite-tower/shared";
import { mixRgb, RAMPS, scaleRgb, tone, type Rgb } from "../../regions/palette.js";
import { across, addBlade, addDisc, addLeaf, emptyForm, paint, type Form, type P3 } from "./form.js";
import { wild } from "./grassForm.js";

/** A wildflower: how many petals and their shape, its colours and how it stands. */
export interface FlowerLook {
  petals: number; petalLength: number; petalWidth: number;
  /** How far the petals rise off flat: 0 a daisy's wheel, 0.8 a cup. */
  cup: number;
  petal: Rgb; petalFoot: Rgb; heart: Rgb; heartR: number;
  heads: number; height: readonly [number, number];
}

/** As lit, a flower's brightest petal stays under white. */
const PETAL = 0.84;
const petal = (c: Rgb) => scaleRgb(c, PETAL);

/** Heads are larger than life for their stems, so a bed's colour is seen from across a meadow. */
const HEAD_SIZE = 1.45;

/** One look per flower colour, in FLOWER_COLOURS' order (paint/smallArt.ts): daisy, buttercup, poppy, cornflower. */
export const FLOWERS: readonly FlowerLook[] = [
  { petals: 11, petalLength: 0.052, petalWidth: 0.021, cup: 0.12, petal: petal(tone(RAMPS.plaster, 1)), petalFoot: petal(tone(RAMPS.plaster, 0.4)),
    heart: petal(tone(RAMPS.gold, 0.5)), heartR: 0.019, heads: 6, height: [0.15, 0.3] },
  { petals: 5, petalLength: 0.036, petalWidth: 0.038, cup: 0.6, petal: petal(tone(RAMPS.gold, 0.9)), petalFoot: petal(tone(RAMPS.gold, 0.1)),
    heart: petal(tone(RAMPS.autumn, -0.1)), heartR: 0.011, heads: 8, height: [0.13, 0.27] },
  { petals: 5, petalLength: 0.056, petalWidth: 0.066, cup: 0.5, petal: petal(tone(RAMPS.clothRed, 0.75)), petalFoot: petal(tone(RAMPS.clothRed, -0.6)),
    heart: scaleRgb(tone(RAMPS.iron, -0.5), 0.8), heartR: 0.014, heads: 5, height: [0.18, 0.33] },
  { petals: 9, petalLength: 0.045, petalWidth: 0.024, cup: 0.42, petal: petal(tone(RAMPS.clothBlue, 0.95)), petalFoot: petal(tone(RAMPS.clothBlue, -0.2)),
    heart: petal(mixRgb(tone(RAMPS.clothBlue, -0.6), tone(RAMPS.clothRed, 0), 0.4)), heartR: 0.013, heads: 6, height: [0.17, 0.32] },
];

const STEM = wild(RAMPS.grass, 0.1), LEAF = wild(RAMPS.leaves, 0.25);

export function addHead(f: Form, look: FlowerLook, at: P3, axis: P3, size: number, up: number, flex: number): void {
  const n = Math.hypot(...axis), a: P3 = [axis[0] / n, axis[1] / n, axis[2] / n], [u, v] = across(a);
  for (let k = 0; k < look.petals; k++) {
    const turn = ((k + 0.2 * Math.sin(k * 5)) / look.petals) * Math.PI * 2, c = Math.cos(turn), s = Math.sin(turn);
    const out: P3 = [u[0] * c + v[0] * s, u[1] * c + v[1] * s, u[2] * c + v[2] * s];
    const way: P3 = [out[0] + a[0] * look.cup, out[1] + a[1] * look.cup, out[2] + a[2] * look.cup];
    const face: P3 = [a[0] - out[0] * look.cup, a[1] - out[1] * look.cup, a[2] - out[2] * look.cup];
    addLeaf(f, [at[0] + out[0] * look.heartR * 0.5, at[1] + out[1] * look.heartR * 0.5, at[2] + out[2] * look.heartR * 0.5], way, face,
      look.petalLength * size, look.petalWidth * size, paint(look.petalFoot), paint(look.petal), up, flex, 0.12, 0.62);
  }
  addDisc(f, [at[0] + a[0] * 0.004, at[1] + a[1] * 0.004, at[2] + a[2] * 0.004], a, look.heartR * size, 6,
    paint(look.heart), paint(scaleRgb(look.heart, 0.78)), up, flex, 0.008);
}

/** A loose clump of one flower: stems of every height, each with a leaf or two, in a skirt of its own leaves. */
export function flowerForm(look: FlowerLook, seed: number): Form {
  const f = emptyForm(), rand = seededRandom(seed), tallest = look.height[1];
  for (let i = 0; i < look.heads; i++) {
    const r = 0.27 * Math.sqrt((i + 0.4) / look.heads), a = i * 2.39996 + rand() * 0.8, x = Math.cos(a) * r, z = Math.sin(a) * r;
    const high = look.height[0] + (tallest - look.height[0]) * rand(), way = rand() * Math.PI * 2, lean = 0.02 + rand() * 0.05;
    for (const twist of [0, Math.PI / 2]) {
      addBlade(f, { x, z, way, lean, height: high, width: 0.011, segments: 2, twist, widestAt: 0.7, root: paint(scaleRgb(STEM, 0.6)), tip: paint(STEM), plantHeight: tallest });
    }
    const up = high / tallest, head: P3 = [x + Math.cos(way) * lean, high, z + Math.sin(way) * lean], tilt = 0.25 + rand() * 0.35, t = rand() * Math.PI * 2;
    addHead(f, look, head, [Math.cos(t) * tilt, 1, Math.sin(t) * tilt], HEAD_SIZE * (0.85 + rand() * 0.35), up, up * up * tallest);
    for (let k = 0; k < 2; k++) {
      const w = rand() * Math.PI * 2;
      addBlade(f, { x, z, way: w, lean: 0.06 + rand() * 0.04, height: 0.05 + rand() * 0.07, width: 0.026, segments: 2, widestAt: 0.45, droop: 0.2,
        root: paint(scaleRgb(LEAF, 0.55)), tip: paint(LEAF), plantHeight: tallest });
    }
  }
  return f;
}

/** Weeds in a crack of the paving: a low rosette and, now and then, one small yellow head. */
export function weedForm(seed: number): Form {
  const f = emptyForm(), rand = seededRandom(seed), green = wild(RAMPS.leaves, -0.1);
  for (let i = 0; i < 9; i++) {
    const way = i * 2.39996;
    addBlade(f, { x: Math.cos(way) * 0.01, z: Math.sin(way) * 0.01, way, lean: 0.05 + rand() * 0.06, height: 0.03 + rand() * 0.06, width: 0.022, segments: 2, widestAt: 0.5, droop: 0.3,
      root: paint(scaleRgb(green, 0.6)), tip: paint(scaleRgb(green, 1.15)), plantHeight: 0.14 });
  }
  addBlade(f, { x: 0, z: 0, way: 1, lean: 0.01, height: 0.11, width: 0.009, segments: 2, root: paint(green), tip: paint(green), plantHeight: 0.14 });
  addHead(f, { ...FLOWERS[1]!, petals: 7, petalWidth: 0.014 }, [0.006, 0.11, 0.008], [0.2, 1, 0.1], 0.55, 0.9, 0.05);
  return f;
}
