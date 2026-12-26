import { SOLID_CELL as C } from "../../../overworld/solids/atlas.js";
import { bake, beam, cone, drum, Geo, type V } from "../../../overworld/solids/geo.js";
import { grounded, lean, slab } from "./kit.js";

/** A rowing boat's ribs from stern to bow, along x: half its width at the foot and the rail, and the rail's height. */
const RIBS = [
  { x: -1.15, foot: 0.24, rail: 0.36, y: 0.46 }, { x: -0.55, foot: 0.36, rail: 0.52, y: 0.4 }, { x: 0.15, foot: 0.36, rail: 0.52, y: 0.4 },
  { x: 0.75, foot: 0.22, rail: 0.36, y: 0.48 }, { x: 1.25, foot: 0.02, rail: 0.04, y: 0.62 },
] as const;

/** `over`: turned keel up, as it's left on a bank for the winter. */
function hull(over: boolean): Geo {
  const g = new Geo(), at = (y: number) => (over ? 0.62 - y : y);
  for (let i = 0; i + 1 < RIBS.length; i++) {
    const a = RIBS[i]!, b = RIBS[i + 1]!;
    for (const side of [-1, 1]) {
      const foot: V = [a.x, at(0), side * a.foot], rail: V = [a.x, at(a.y), side * a.rail];
      const points: V[] = [foot, [b.x, at(0), side * b.foot], [b.x, at(b.y), side * b.rail], rail];
      g.poly(points, [[0, 0], [0.4, 0], [0.4, 0.35], [0, 0.35]], C.wood, [0, 0, side]);
      beam(g, rail, points[2]!, 0.07, C.woodDark);
    }
    g.poly([[a.x, at(0.02), -a.foot], [b.x, at(0.02), -b.foot], [b.x, at(0.02), b.foot], [a.x, at(0.02), a.foot]],
      [[0, 0], [0.4, 0], [0.4, 0.4], [0, 0.4]], over ? C.wood : C.woodDark, [0, 1, 0]);
  }
  const s = RIBS[0];
  g.poly([[s.x, at(0), -s.foot], [s.x, at(0), s.foot], [s.x, at(s.y), s.rail], [s.x, at(s.y), -s.rail]], [[0, 0], [0.3, 0], [0.35, 0.3], [0, 0.3]], C.woodDark, [-1, 0, 0]);
  if (over) beam(g, [-1.15, 0.64, 0], [1.2, 0.64, 0], 0.07, C.woodDark);
  else for (const x of [-0.6, 0.3]) g.box([x - 0.12, 0.26, -0.45], [x + 0.12, 0.31, 0.45], C.planks, C.wood);
  return g;
}

/** A boat lying off the bank by its post, with nothing tying it there. */
export function boatWithNoRope(): Geo {
  const g = new Geo();
  bake(g, hull(false), { x: -0.1, y: 0, z: -0.15, yaw: 0.35, scale: 1 });
  beam(g, [-0.75, 0.36, -0.1], [0.75, 0.42, -0.6], 0.05, C.wood);
  const post = new Geo();
  post.box([-0.09, 0, -0.09], [0.09, 1, 0.09], C.wood, C.woodDark);
  bake(g, lean(post, 0.06, -0.04), { x: 1.2, y: 0, z: 0.75, yaw: 0.3, scale: 1 });
  return g;
}

export function upturnedBoat(): Geo {
  const g = new Geo();
  bake(g, hull(true), { x: 0, y: 0, z: 0.1, yaw: -0.45, scale: 1 });
  beam(g, [-1.1, 0.05, -0.75], [0.9, 0.05, -0.85], 0.06, C.wood);
  return grounded(g);
}

/** The belfry's own rope, coiled and set down with care, its loose end run out on the ground. */
export function bellRope(): Geo {
  const g = new Geo();
  for (const [r, y] of [[0.36, 0.06], [0.34, 0.17], [0.3, 0.28], [0.17, 0.06]] as const) {
    for (let i = 0; i < 12; i++) {
      const at = (k: number): V => [Math.cos((k / 12) * Math.PI * 2) * r, y, Math.sin((k / 12) * Math.PI * 2) * r];
      beam(g, at(i), at(i + 1), 0.11, C.rope, false);
    }
  }
  const end: V[] = [[0.3, 0.06, -0.1], [0.5, 0.05, -0.35], [0.36, 0.05, -0.6], [0.05, 0.05, -0.55]];
  for (let i = 0; i + 1 < end.length; i++) beam(g, end[i]!, end[i + 1]!, 0.09, C.rope);
  // Its woollen hand-grip, wound red once.
  beam(g, [0.05, 0.06, -0.55], [-0.35, 0.07, -0.62], 0.15, C.target);
  return grounded(g);
}

/** The fishing hut on its stilts at the pier's end, door to the planks, rods left leaning by it. */
export function fishingHut(): Geo {
  const g = new Geo(), deck = 0.34;
  for (const x of [-1.3, 0, 1.25]) for (const z of [-1.25, 1.25]) g.box([x - 0.08, 0, z - 0.08], [x + 0.08, deck, z + 0.08], C.woodDark, C.woodDark);
  g.box([-1.5, deck - 0.09, -1.4], [1.4, deck, 1.4], C.woodDark, C.planks);
  const [x0, x1, z0, z1, wallY, ridgeY] = [-0.85, 1.2, -0.85, 1.1, 1.75, 2.6];
  g.box([x0, deck, z0], [x1, wallY, z1], C.planks);
  const mid = (z0 + z1) / 2, half = (z1 - z0) / 2 + 0.25, slope = Math.hypot(half, ridgeY - wallY + 0.2);
  for (const side of [-1, 1]) {
    g.quad([x0 - 0.3, wallY - 0.2, mid + side * half], [x1 - x0 + 0.5, 0, 0], [0, ridgeY - wallY + 0.2, -side * half], C.woodDark, [0, half / slope, (side * 0.8) / slope]);
  }
  for (const x of [x0, x1]) g.poly([[x, wallY, z0], [x, wallY, z1], [x, ridgeY, mid]], [[0, 0], [0.95, 0], [0.48, 0.42]], C.planks, [x === x0 ? -1 : 1, 0, 0]);
  beam(g, [x0 - 0.36, ridgeY, mid], [x1 + 0.26, ridgeY, mid], 0.11, C.wood);
  // The door, the pier's side, and a shuttered window over the water.
  g.box([x0 - 0.04, deck, -0.3], [x0, 1.5, 0.35], C.ironDark, C.wood);
  g.box([0, 0.95, z0 - 0.04], [0.55, 1.4, z0], C.ironDark, C.wood);
  g.box([0.58, 0.92, z0 - 0.07], [0.88, 1.43, z0 - 0.02], C.wood, C.woodDark);
  g.box([-1.62, 0, -0.35], [-1.38, 0.18, 0.4], C.wood, C.planks);
  // Rods leant on the eave from outside it.
  for (const [x, tx] of [[-1.2, -0.75], [-0.95, -0.35]] as const) beam(g, [x, deck, -1.34], [tx, 2, -1.18], 0.04, C.wood);
  drum(g, [-1.15, deck + 0.18, 0.95], [0, 1, 0], 0.2, 0.18, 10, C.planks, C.ironDark);
  return g;
}

/** Nets hung to dry between two trestles, and an eel pot. */
export function netRack(): Geo {
  const g = new Geo(), barY = 1.35;
  for (const x of [-1.3, 0.85]) for (const z of [-0.38, 0.38]) beam(g, [x, 0, z], [x, barY + 0.12, -z * 0.12], 0.08, C.wood);
  beam(g, [-1.5, barY, 0], [1.05, barY, 0], 0.08, C.woodDark);
  const sag = (t: number) => 0.28 + 0.22 * Math.sin(t * Math.PI * 3) ** 2;
  for (let i = 0; i <= 12; i++) {
    const t = i / 12, x = -1.25 + t * 2.05;
    beam(g, [x, barY, 0.02], [x + 0.17, sag(t), 0.12], 0.022, C.rope, false);
    beam(g, [x + 0.17, barY, 0.02], [x, sag(t), 0.12], 0.022, C.rope, false);
    drum(g, [x + 0.08, sag(t), 0.12], [1, 0, 0], 0.05, 0.05, 6, C.wood, C.wood);
  }
  cone(g, 1.35, -0.1, 9, 0.25, 0, 0.25, 0.42, C.sacking);
  cone(g, 1.35, -0.1, 9, 0.25, 0.42, 0.1, 0.6, C.rope);
  return grounded(g);
}

/** Seven stakes the Kobolds drove along the south shore, each cut with one notch more than the last. */
export function koboldTally(rand: () => number): Geo {
  const g = new Geo();
  for (let i = 0; i < 7; i++) {
    const h = 1.15 + rand() * 0.15, stake = new Geo();
    stake.box([-0.1, 0, -0.1], [0.1, h, 0.1], C.wood);
    cone(stake, 0, 0, 4, 0.14, h, 0, h + 0.2, C.wood);
    for (let k = 0; k <= i; k++) stake.box([-0.115, h - 0.14 - k * 0.115, -0.115], [0.115, h - 0.085 - k * 0.115, 0.115], C.ironDark, C.ironDark);
    if (i === 6) stake.box([-0.14, h - 0.02, -0.14], [0.14, h + 0.05, 0.14], C.target, C.target);
    bake(g, lean(stake, (rand() - 0.5) * 0.12, (rand() - 0.5) * 0.12), { x: -3 + i, y: 0, z: (rand() - 0.5) * 0.3, yaw: (rand() - 0.5) * 0.4, scale: 1 });
  }
  return g;
}

/** The old crossroads' post: two arms for the shore road, and a third nobody took down, pointing out at the lake. */
export function wayPost(): Geo {
  const g = new Geo();
  g.box([-0.1, 0, -0.1], [0.1, 2.3, 0.1], C.wood, C.woodDark);
  cone(g, 0, 0, 4, 0.17, 2.3, 0, 2.5, C.woodDark);
  const arm = (y: number, length: number, yaw: number) => {
    const board = new Geo();
    slab(board, [[0.05, y], [length - 0.18, y], [length, y + 0.15], [length - 0.18, y + 0.3], [0.05, y + 0.3]], -0.13, -0.08, C.planks, C.wood);
    bake(g, board, { x: 0, y: 0, z: 0, yaw, scale: 1 });
  };
  arm(1.85, 0.85, -0.8);
  arm(1.5, 0.85, 0.8);
  // West, over the water, hanging by one nail.
  const lost = new Geo();
  slab(lost, [[-0.05, 1.05], [-0.72, 0.85], [-0.86, 0.95], [-0.8, 1.14], [-0.05, 1.35]], -0.13, -0.08, C.planks, C.wood);
  bake(g, lost, { x: 0, y: 0, z: 0, yaw: 0, scale: 1 });
  return lean(g, 0.05, 0.02);
}

/** Cut reeds bound and stood up to dry, one bundle fallen. */
export function reedStooks(rand: () => number): Geo {
  const g = new Geo();
  for (const [x, z] of [[-1.05, 0.05], [-0.3, -0.15], [0.45, 0.1]] as const) {
    const h = 1.25 + rand() * 0.2, stook = new Geo();
    cone(stook, 0, 0, 9, 0.36, 0, 0.14, h * 0.62, C.rope);
    cone(stook, 0, 0, 9, 0.17, h * 0.58, 0.17, h * 0.66, C.sacking);
    cone(stook, 0, 0, 9, 0.14, h * 0.66, 0.3, h, C.rope);
    cone(stook, 0, 0, 9, 0.3, h, 0, h + 0.12, C.rope);
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2 + rand(), r = 0.18 + rand() * 0.14;
      beam(stook, [Math.cos(a) * 0.1, h * 0.7, Math.sin(a) * 0.1], [Math.cos(a) * r, h + 0.12 + rand() * 0.15, Math.sin(a) * r], 0.035, C.rope, false);
    }
    bake(g, lean(stook, (rand() - 0.5) * 0.16, (rand() - 0.5) * 0.16), { x, y: 0, z, yaw: 0, scale: 1 });
  }
  drum(g, [1.15, 0.2, -0.1], [0.35, 0, 1], 0.2, 0.42, 9, C.rope, C.sacking);
  return grounded(g);
}
