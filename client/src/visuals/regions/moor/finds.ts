import { SOLID_CELL as C } from "../../overworld/solids/atlas.js";
import { beam, Geo } from "../../overworld/solids/geo.js";
import { DARK, GRIT, WORN, heap, standing, stone } from "./stones.js";

type Shape = (rand: () => number) => Geo;

/** The great cairn: head-high and more, one long stone wedged upright in its peak. */
export const cairn: Shape = (rand) => {
  const g = new Geo();
  heap(g, rand, 0, 0, 1.6, 2.15, 0.52);
  standing(g, rand, 0.05, 0, 3.1, 0.34, 0.5);
  return g;
};

/** The row nobody planned: a little cairn for each avatar somebody remembered, each a different hand's. */
export const remembered = (many: number): Shape => (rand) => {
  const g = new Geo();
  for (let i = 0; i < many; i++) {
    const x = i - (many - 1) / 2 + (rand() - 0.5) * 0.12, high = 0.45 + rand() * 0.6;
    heap(g, rand, x, (rand() - 0.5) * 0.15, 0.4 + rand() * 0.08, high, 0.3);
    if (rand() < 0.4) stone(g, rand, { at: [x, high + 0.16, 0], half: [0.07, 0.2, 0.05], yaw: rand() * 3 });
  }
  return g;
};

/** A stone to walk by: slim, as high as a walker's shoulder, small ones packed round its foot. */
export const waymark: Shape = (rand) => {
  const g = new Geo();
  standing(g, rand, 0, 0, 1.45 + rand() * 0.35, 0.25, rand() * 3);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.3 + rand();
    stone(g, rand, { at: [Math.cos(a) * 0.36, 0.08, Math.sin(a) * 0.36], half: [0.17, 0.1, 0.13], yaw: rand() * 3 });
  }
  return g;
};

/** A stone of the ring that fell: rain stands in a cup worn in its upper face, too round for weather. */
export const cupStone: Shape = (rand) => {
  const g = new Geo();
  stone(g, rand, { at: [0, 0.27, 0], half: [1.55, 0.3, 0.62], yaw: 0.08, side: GRIT, top: WORN });
  // Its lip is worn nearly flush; the water in it is dark.
  g.ring(-0.35, 0, 14, 0.42, 0.5, 0.33, 0.63, WORN);
  g.disc(-0.35, 0, 14, 0.335, 0.63, GRIT, 0.27);
  g.disc(-0.35, 0, 14, 0.275, 0.628, C.bronzeDark);
  stone(g, rand, { at: [1.45, 0.12, -0.3], half: [0.22, 0.14, 0.18], yaw: 1 });
  return g;
};

/** The quarry's sledge, its block still roped on, one runner sunk: somebody meant to come back for it. */
export const sledge: Shape = (rand) => {
  const g = new Geo();
  for (const z of [-0.36, 0.36]) {
    beam(g, [-0.95, 0.1, z], [0.8, 0.13, z], 0.14, C.woodDark);
    beam(g, [0.8, 0.13, z], [1.12, 0.42, z], 0.13, C.woodDark);
  }
  for (const x of [-0.75, -0.25, 0.25, 0.7]) beam(g, [x, 0.22, -0.46], [x, 0.23, 0.46], 0.11, C.wood);
  g.box([-0.72, 0.28, -0.34], [0.5, 0.86, 0.34], C.cutPlain, C.cutPlain);
  for (const x of [-0.45, 0.22]) {
    for (const z of [-0.36, 0.36]) beam(g, [x, 0.2, z], [x, 0.89, z], 0.045, C.rope, false);
    beam(g, [x, 0.88, -0.37], [x, 0.88, 0.37], 0.045, C.rope, false);
  }
  beam(g, [1.1, 0.4, -0.36], [1.1, 0.4, 0.36], 0.08, C.wood);
  beam(g, [1.1, 0.36, 0.1], [1.32, 0.03, 0.3], 0.04, C.rope, false);
  stone(g, rand, { at: [-1.1, 0.1, 0.1], half: [0.16, 0.1, 0.2], yaw: 0.4, side: C.cutPlain, top: C.cutPlain });
  return g;
};

/** The house with most of a roof: low rough walls, a sagging plank roof weighted with stones, one end fallen in. */
export const hut: Shape = (rand) => {
  const g = new Geo(), L = 1.5, W = 1;
  g.box([-L, 0, -W], [L, 1.05, W], DARK);
  for (let i = 0; i < 26; i++) {
    const south = i < 16, l = south ? ((i % 8) / 7) * 2 - 1 : ((i % 5) / 4) * 2 - 1, y = south ? (i < 8 ? 0.2 : 0.72) : (i < 21 ? 0.2 : 0.72);
    const at = south ? [l * (L - 0.15), y, -W] as const : [(i % 2 ? 1 : -1) * L, y, l * (W - 0.15)] as const;
    stone(g, rand, { at, half: south ? [0.24, 0.25, 0.14] : [0.14, 0.25, 0.24], yaw: (rand() - 0.5) * 0.1 });
  }
  g.quad([-0.65, 0, -W - 0.17], [0.62, 0, 0], [0, 0.92, 0], C.ironDark, [0, 0, -1], true);
  beam(g, [-0.75, 0.96, -W - 0.12], [0.08, 0.98, -W - 0.12], 0.14, C.woodDark);
  beam(g, [-L - 0.2, 1.98, 0], [L + 0.2, 1.86, 0], 0.12, C.woodDark);
  for (let i = 0; i < 11; i++) {
    const x = -L - 0.1 + i * 0.31, sag = 0.05 * Math.sin(i * 1.7);
    for (const z of [-1, 1]) {
      // The hole the rain gets in by: two boards gone from the side you see first, a third snapped short.
      if (z < 0 && (i === 7 || i === 8)) continue;
      const reach = z < 0 && i === 6 ? 0.45 : 1;
      g.quad([x, 1.95 + sag, 0], [0.29, 0, 0], [0, -0.85 * reach, z * 1.32 * reach], i % 3 ? C.planks : C.woodDark, [0, 1, z], true);
    }
  }
  for (const [x, z] of [[-1.1, -0.6], [-0.2, -0.75], [1.2, -0.5], [0.4, 0.7]] as const) {
    stone(g, rand, { at: [x, 1.95 - Math.abs(z) * 0.64 + 0.08, z], half: [0.17, 0.1, 0.14], yaw: rand() * 3 });
  }
  return g;
};

/** Peat cut and stood up to dry, three little stacks of it, and nobody back to carry it home. */
export const peat: Shape = (rand) => {
  const g = new Geo();
  for (const [x, z, courses] of [[-0.58, 0.05, 4], [0.1, -0.12, 5], [0.68, 0.12, 3]] as const) {
    for (let k = 0; k < courses; k++) {
      const long = 0.3 - k * 0.035, y = k * 0.15, shift = (rand() - 0.5) * 0.05;
      for (const side of [-1, 1]) {
        const along = k % 2 === 0, o = side * long * 0.52, w = long * 0.42;
        g.box([x + shift + (along ? -long : o - w), y, z + (along ? o - w : -long)], [x + shift + (along ? long : o + w), y + 0.14, z + (along ? o + w : long)], C.woodDark, k === courses - 1 ? DARK : C.woodDark);
      }
    }
  }
  return g;
};

/** The moor's edge over the quarry, `length` along z: the crag the ring's stones were split from, its columns still
 * standing against the cut, broken lower towards the heather, and the fallen ones at its foot. */
export const crag = (length: number): Shape => (rand) => {
  const g = new Geo(), half = length / 2;
  for (const [x, step, wide, low, high] of [[-0.62, 0.62, 0.6, 4.7, 0.7], [0.12, 0.66, 0.5, 2.4, 1.9], [0.72, 0.8, 0.4, 0.8, 1.5]] as const) {
    for (let z = -half + wide * 0.7; z < half - wide * 0.5; z += step * (0.85 + rand() * 0.3)) {
      standing(g, rand, x + (rand() - 0.5) * 0.14, z, low + rand() * high, wide * (0.9 + rand() * 0.25), rand() * 3);
    }
  }
  for (let z = -half + 0.4; z < half - 0.4; z += 0.6 + rand() * 0.7) {
    const big = 0.2 + rand() * 0.2;
    stone(g, rand, { at: [0.98 + (rand() - 0.5) * 0.16, big * 0.5, z], half: [big, big * 0.7, big * 0.8], yaw: rand() * 3 });
  }
  return g;
};
