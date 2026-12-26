import { SOLID_CELL as C } from "../../overworld/solids/atlas.js";
import { beam, cone, Geo, type V } from "../../overworld/solids/geo.js";
import { ball, block } from "./shapes.js";

/** A plinth, swept clean, with nothing on it: only a paler square where something was going to stand. */
export function emptyPlinth(): Geo {
  const g = new Geo();
  block(g, 0, 0, 2, 2, 0, 0.18, C.footing);
  block(g, 0, 0, 1.7, 1.7, 0.18, 0.36, C.cutPlain);
  block(g, 0, 0, 1.3, 1.3, 0.36, 1.2, C.cutBlocks);
  block(g, 0, 0, 1.56, 1.56, 1.2, 1.4, C.cutPlain, C.footing, C.footing);
  block(g, 0, 0, 1, 1, 1.4, 1.42, C.cutPlain);
  return g;
}

/** Six boulders, each the same as the last down to the band of lichen, stacked like shot. */
export function sameBoulders(): Geo {
  const g = new Geo(), r = 0.5, belt = (i: number) => (i === 4 ? C.ruinTop : C.cutPlain);
  for (const [x, y] of [[-1, 0], [0, 0], [1, 0], [-0.5, 0.86], [0.5, 0.86], [0, 1.72]] as const) ball(g, x, y, 0, r, belt);
  return g;
}

/** A tree from the north, and from the south a sawn face, flat from root to crown: it has no far side. */
export function halfTree(): Geo {
  const g = new Geo(), rows: readonly (readonly [number, number])[] = [[0, 0.42], [0.3, 0.3], [1.6, 0.24], [2.8, 0.18], [3.6, 0.07]];
  const sides = 7, at = (i: number, r: number, y: number): V => [Math.cos((i / sides) * Math.PI) * r, y, Math.sin((i / sides) * Math.PI) * r];
  for (let k = 0; k + 1 < rows.length; k++) {
    const [y0, r0] = rows[k]!, [y1, r1] = rows[k + 1]!;
    for (let i = 0; i < sides; i++) {
      const mid = ((i + 0.5) / sides) * Math.PI, out: V = [Math.cos(mid), 0, Math.sin(mid)];
      g.poly([at(i, r0, y0), at(i + 1, r0, y0), at(i + 1, r1, y1), at(i, r1, y1)], [[0, 0], [0.15, 0], [0.15, 0.6], [0, 0.6]], C.cutPlain, out);
    }
    g.poly([[-r0, y0, 0], [r0, y0, 0], [r1, y1, 0], [-r1, y1, 0]], [[0.3, 0], [0.7, 0], [0.7, 0.8], [0.3, 0.8]], C.footing, [0, 0, -1]);
  }
  // Its limbs all go the one way too, or lie along the cut.
  for (const [a, b, w] of [
    [[0.05, 1.9, 0.08], [0.76, 2.9, 0.12], 0.11], [[-0.05, 1.5, 0.08], [-0.78, 2.4, 0.12], 0.12], [[0, 2.5, 0.1], [0.3, 3.4, 0.76], 0.09],
    [[0, 2.1, 0.1], [-0.35, 3, 0.78], 0.1], [[-0.5, 2.02, 0.12], [-0.6, 2.9, 0.4], 0.07], [[0.45, 2.45, 0.12], [0.5, 3.4, 0.3], 0.07],
  ] as [V, V, number][]) beam(g, a, b, w, C.cutPlain);
  return g;
}

/** A snapped trunk by the first fire, with a hunter's arrow in it, shoulder high, on the side the way passes. */
export function arrowTrunk(): Geo {
  const g = new Geo();
  cone(g, 0, 0, 9, 0.44, 0, 0.32, 0.3, C.cutPlain);
  cone(g, 0, 0, 9, 0.32, 0.3, 0.25, 2.3, C.cutPlain);
  cone(g, 0, 0, 9, 0.25, 2.3, 0.03, 2.75, C.cutPlain);
  beam(g, [-0.1, 1.7, 0], [-0.75, 2.3, 0.2], 0.12, C.cutPlain);
  const tail: V = [0.88, 1.42, -0.12];
  beam(g, [0.2, 1.25, 0], tail, 0.045, C.woodDark);
  for (const [dy, dz] of [[0.09, 0], [0, 0.09]] as const) {
    g.box([0.62, 1.39 - dy, -0.1 - dz], [0.87, 1.4 + dy, -0.09 + dz], C.target, C.target);
  }
  return g;
}

const HOUSE = { w: 4.7, d: 3.7, wallY: 2.3, ridgeY: 3.7, eave: 0.3 };
/** A house with a roof and a chimney, and no door, and no window. */
export function shutHouse(): Geo {
  const g = new Geo(), { w, d, wallY, ridgeY, eave } = HOUSE, x = w / 2, z = d / 2;
  block(g, 0, 0, w + 0.2, d + 0.2, 0, 0.25, C.footing);
  block(g, 0, 0, w, d, 0.25, wallY, C.cutPlain);
  for (const s of [-1, 1] as const) {
    g.face([[s * x, wallY, -z], [s * x, wallY, z], [s * x, ridgeY - 0.1, 0]], [s * x, wallY, -z], [0, 0, 1], [0, 1, 0], C.cutPlain, [s, 0, 0]);
    const low = wallY - (eave / z) * (ridgeY - wallY), o: V = [-x - eave, low, s * (z + eave)];
    g.quad(o, [w + eave * 2, 0, 0], [0, ridgeY - low, -s * (z + eave)], C.footing, [0, 1, s]);
    g.quad([o[0], low - 0.12, o[2]], [w + eave * 2, 0, 0], [0, 0.12, 0], C.cutPlain, [0, 0, s]);
  }
  block(g, 1.4, 0, 0.6, 0.6, 2.6, 4.3, C.cutBlocks, C.cutPlain);
  return g;
}

/** A loom as tall as a house, strung on its west side as far as somebody got, each thread with its weight. */
export function bareLoom(): Geo {
  const g = new Geo(), top = 3.2;
  for (const x of [-1.4, 1.4]) {
    beam(g, [x, 0, 0], [x, top + 0.2, 0], 0.18, C.cutPlain);
    beam(g, [x, 0.1, -0.45], [x, 1.3, 0], 0.1, C.cutPlain);
  }
  beam(g, [-1.75, top, 0], [1.75, top, 0], 0.2, C.cutPlain);
  beam(g, [-1.4, 1.1, 0.12], [1.4, 1.1, 0.12], 0.08, C.cutPlain);
  for (let i = 0; i < 9; i++) {
    const x = -1.2 + i * 0.165;
    beam(g, [x, 0.4, 0], [x, top, 0], 0.028, C.rope, false);
    cone(g, x, 0, 6, 0.06, 0.24, 0.045, 0.42, C.footing);
  }
  return g;
}

/** A mason's line, pegged out for a row that never came, its last peg down. */
export function peggedLine(): Geo {
  const g = new Geo();
  const xs = [-2.3, -1.15, 0, 1.15];
  for (const x of xs) beam(g, [x, 0, 0], [x, 0.6, 0], 0.09, C.wood);
  for (let i = 0; i + 1 < xs.length; i++) beam(g, [xs[i]!, 0.5, 0], [xs[i + 1]!, 0.5, 0], 0.03, C.rope, false);
  beam(g, [1.15, 0.5, 0], [1.9, 0.03, 0.12], 0.03, C.rope, false);
  beam(g, [1.8, 0.05, 0.2], [2.35, 0.05, 0.02], 0.09, C.wood);
  return g;
}

/** A stone seat, set to look into the trees. */
export function seat(): Geo {
  const g = new Geo();
  for (const x of [-0.65, 0.65]) block(g, x, 0, 0.3, 0.6, 0, 0.42, C.footing);
  block(g, 0, 0, 1.9, 0.7, 0.42, 0.58, C.cutPlain, C.cutPlain, C.footing);
  return g;
}
