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

  head(g);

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

/** The head: how high its middle stands, and how far each lock of hair stands out from the skull. */
const HEAD = { y: 2.6, lock: 0.09, locks: 13 } as const;

/**
 * A head a little large, so it reads from the street: a face with a brow, a nose and a chin, and hair in locks that
 * spread from a parting at the crown, frame the face and fall past the nape onto the shoulders. The game looks down on
 * it from any side, so nothing rings it: a circlet there read as a blindfold, or as an empty ring from behind.
 */
function head(g: Geo): void {
  const middle = HEAD.y;
  // The face's outline by height: [height over the head's middle, radius across, front, how deep its shade].
  const face: readonly [number, number, number, number][] = [
    [-0.23, 0, 0, 0.6], [-0.225, 0.05, 0.1, 0.5], [-0.19, 0.1, 0.165, 0.25], [-0.13, 0.145, 0.185, 0.12], [-0.06, 0.17, 0.192, 0.05],
    [0.0, 0.176, 0.184, 0.1], [0.035, 0.178, 0.176, 0.15], [0.06, 0.178, 0.186, 0], [0.12, 0.165, 0.165, 0.05], [0.19, 0.1, 0.09, 0.1],
  ];
  loft(g, face.map(([dy, rx, rz]) => ringAt(0, middle + dy, -0.02, SIDES, () => [rx, rz])), C.bronze, (i, j) => {
    // The eyes lie in shade under the brow, either side of the nose.
    const a = (j / SIDES) * Math.PI * 2, off = Math.abs(Math.min(a, Math.PI * 2 - a) - 0.45), eye = i === 5 || i === 6;
    return eye && off < 0.2 ? 0.8 : face[i]![3];
  });
  limb(g, [0, middle + 0.06, -0.2], [0, middle - 0.055, -0.235], (f) => 0.016 + f * 0.014, C.bronze, 8, 2);

  // The hair: open over the face up to the brow, its locks cut in as the robe's folds are.
  const lock = (a: number) => Math.cos(a * HEAD.locks);
  const cap: V[][] = [], N = SIDES * 3;
  const hair: readonly [number, number, number, number][] = [
    // Height over the middle, radius across, front to back, how far its middle lies behind the head's.
    [0.262, 0, 0, 0.03], [0.255, 0.06, 0.06, 0.03], [0.225, 0.125, 0.13, 0.03], [0.17, 0.182, 0.195, 0.02], [0.115, 0.205, 0.222, 0.02], [0.08, 0.214, 0.218, 0.03],
    [0.02, 0.225, 0.215, 0.05], [-0.08, 0.225, 0.2, 0.07], [-0.2, 0.215, 0.18, 0.085], [-0.32, 0.225, 0.165, 0.1], [-0.42, 0.2, 0.13, 0.12],
    [-0.46, 0.1, 0.06, 0.13],
  ];
  for (const [dy, rx, rz, back] of hair) {
    // Below the brow the front is swept aside to the temples, so the face stands clear of it.
    const open = smoothstep(0.12, 0.03, dy);
    cap.push(ringAt(0, middle + dy, back, N, (a) => {
      const front = Math.max(0, Math.cos(a)), out = 1 + HEAD.lock * lock(a) * smoothstep(0.26, 0.1, dy);
      return [rx * out, rz * out * (1 - open * 0.62 * front)];
    }));
  }
  loft(g, cap, C.bronze, (i, j) => 0.62 - 0.3 * lock((j / N) * Math.PI * 2) * Math.min(1, i / 3));
}

const smoothstep = (from: number, to: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
