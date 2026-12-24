import { SOLID_CELL as C } from "./atlas.js";
import { Geo, type V } from "./geo.js";
import { limb, loft, ringAt } from "./loft.js";

/**
 * The market's statue: a robed figure in weathered bronze, both hands resting on the pommel of a sword planted point
 * down before it, on a cast base. Its form is in the shape, not the paint (folds that catch the light, a head, square
 * shoulders, arms), so it reads at a glance from the street and in lamplight. In tiles, standing on the origin and
 * facing -z.
 */
export const STATUE = { widthTiles: 1.3, heightTiles: 3.0 } as const;

const SIDES = 28;
/** The robe's folds: how many round it, and how deep (a share of its radius) by height. */
const FOLDS = 9;
const foldDepth = (y: number) => 0.09 * Math.max(0, 1 - y / 1.35) + 0.015;

/** The body's outline by height: [height, radius across, radius front to back]. */
const BODY: readonly [number, number, number][] = [
  [0.14, 0.5, 0.46], [0.22, 0.52, 0.48], [0.55, 0.47, 0.42], [0.95, 0.39, 0.34], [1.3, 0.31, 0.26],
  [1.45, 0.3, 0.24], [1.75, 0.33, 0.25], [1.98, 0.37, 0.25], [2.1, 0.38, 0.24], [2.18, 0.35, 0.22],
  [2.25, 0.24, 0.17], [2.31, 0.13, 0.12], [2.42, 0.115, 0.11],
];

export function statueShape(): Geo {
  const g = new Geo();
  // The cast base: an eight-sided slab with a bevelled top.
  const base = (y: number, r: number) => ringAt(0, y, 0, 8, () => [r, r]);
  loft(g, [base(0, 0), base(0, 0.6), base(0.1, 0.6), base(0.14, 0.56), base(0.14, 0)], C.bronzeDark);

  // Robe and body, its folds cut into the shape: a fold's crease is shaded deep in the cell, its ridge raised.
  const crease = (a: number) => Math.max(0, -Math.cos(a * FOLDS));
  const rings = BODY.map(([y, rx, rz]) => ringAt(0, y, 0, SIDES * 2, (a) => {
    const fold = 1 + foldDepth(y) * Math.cos(a * FOLDS);
    return [rx * fold, rz * fold];
  }));
  loft(g, rings, C.bronze, (i, j) => {
    const y = BODY[i]![0], a = (j / (SIDES * 2)) * Math.PI * 2;
    return crease(a) * Math.min(1, foldDepth(y) / 0.06) * 0.85 + (y > 2.2 ? 0.25 : 0);
  });
  // A belt at the waist, and a mantle's edge over the shoulders.
  loft(g, [1.38, 1.4, 1.46, 1.48].map((y, i) => ringAt(0, y, 0, SIDES, () => (i % 3 ? [0.33, 0.27] : [0.3, 0.24]))), C.bronzeLight);

  // The head, a little large so it reads from the street, under a plain circlet.
  const HEAD = { y: 2.6, r: 0.2 };
  const head: V[][] = [];
  for (let k = 0; k <= 8; k++) {
    const t = -Math.PI / 2 + (k / 8) * Math.PI, y = HEAD.y + Math.sin(t) * HEAD.r * 1.08, r = Math.cos(t) * HEAD.r;
    head.push(ringAt(0, y, 0.01, SIDES, () => [r, r * 0.95]));
  }
  loft(g, head, C.bronze, (i) => (i < 3 ? 0.55 : 0.15));
  // Hair falling to the nape, its crown well above the circlet, so from behind it's a head and not an empty ring: a second, fuller cap behind the face, so the head has a front and a back.
  const hair: V[][] = [];
  for (let k = 0; k <= 6; k++) {
    const t = -Math.PI / 3.4 + (k / 6) * (Math.PI / 2 + Math.PI / 3.4), y = HEAD.y + Math.sin(t) * HEAD.r * 1.25, r = Math.cos(t) * HEAD.r * 1.07;
    hair.push(ringAt(0, y, 0.045, SIDES, () => [r, r * 0.95]));
  }
  loft(g, hair, C.bronze, () => 0.75);
  loft(g, [2.62, 2.633, 2.677, 2.69].map((y, i) => ringAt(0, y, 0.03, SIDES, () => (i % 3 ? [0.226, 0.22] : [0.208, 0.202]))), C.bronzeLight);

  // The sword, planted point down before it: blade, guard, grip and pommel.
  const SWORD_Z = -0.47;
  g.box([-0.05, 0.14, SWORD_Z - 0.018], [0.05, 1.5, SWORD_Z + 0.018], C.bronzeLight, C.bronzeLight);
  g.box([-0.2, 1.5, SWORD_Z - 0.035], [0.2, 1.57, SWORD_Z + 0.035], C.bronzeDark, C.bronzeLight, false, C.bronzeDark);
  limb(g, [0, 1.57, SWORD_Z], [0, 1.74, SWORD_Z], () => 0.028, C.bronzeDark, 8, 1);
  limb(g, [0, 1.8, SWORD_Z], [0, 1.84, SWORD_Z], () => 0.045, C.bronzeLight, 8, 1);

  // Arms: wide sleeves from the shoulders, forearms forward to both hands on the pommel.
  for (const side of [-1, 1]) {
    const shoulder: V = [side * 0.36, 2.1, 0.02], elbow: V = [side * 0.4, 1.7, -0.14], hand: V = [side * 0.055, 1.76, SWORD_Z + 0.01];
    limb(g, shoulder, elbow, (f) => 0.12 + f * 0.02, C.bronze);
    limb(g, elbow, [side * 0.12, 1.75, SWORD_Z + 0.06], (f) => 0.13 - f * 0.06, C.bronze);
    limb(g, [side * 0.1, 1.76, SWORD_Z + 0.04], hand, () => 0.055, C.bronze, 8, 1);
  }
  return g;
}
