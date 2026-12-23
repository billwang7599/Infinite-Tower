import { SOLID_CELL as C } from "./atlas.js";
import { bake, beam, cone, drum, Geo, type V } from "./geo.js";

/**
 * Each solid prop's low-poly shape, in tiles, standing on the origin and facing -z (the camera's side at its first
 * turn). Sizes follow each old sprite's: its width and height at 16 pixels a tile.
 */

/** The statue's figure: a robed, crowned bronze figure holding a sword up, on a bronze base. */
export const STATUE = { widthTiles: 1.3, heightTiles: 3.8 } as const;

export function statueShape(): Geo {
  const g = new Geo();
  g.box([-0.62, 0, -0.5], [0.62, 0.12, 0.5], C.bronzeDark, C.bronzeDark);
  cone(g, 0, 0, 8, 0.56, 0.12, 0.3, 2.3, C.bronze);
  cone(g, 0, 0, 8, 0.3, 2.3, 0.35, 2.45, C.bronze);
  cone(g, 0, 0, 8, 0.35, 2.45, 0.12, 2.56, C.bronze);
  cone(g, 0, 0, 8, 0.12, 2.56, 0.2, 2.66, C.bronzeLight);
  cone(g, 0, 0, 8, 0.2, 2.66, 0.2, 2.92, C.bronzeLight);
  cone(g, 0, 0, 8, 0.24, 2.92, 0.24, 3.0, C.bronze);
  cone(g, 0, 0, 8, 0.17, 3.0, 0.08, 3.14, C.bronzeDark);
  g.box([-0.08, 2.92, -0.25], [0.08, 3.12, -0.2], C.bronzeLight);
  // The left arm hangs at its side; the right holds the sword upright by its head.
  beam(g, [-0.33, 2.4, 0], [-0.42, 1.72, -0.06], 0.16, C.bronze);
  beam(g, [0.32, 2.4, 0], [0.47, 2.04, -0.08], 0.16, C.bronze);
  beam(g, [0.47, 2.04, -0.08], [0.44, 2.33, -0.16], 0.14, C.bronze);
  beam(g, [0.44, 2.18, -0.17], [0.44, 2.46, -0.17], 0.06, C.bronzeDark);
  g.box([0.28, 2.46, -0.21], [0.6, 2.53, -0.13], C.bronzeDark, C.bronzeDark);
  g.box([0.4, 2.53, -0.19], [0.48, 3.75, -0.15], C.bronzeLight, C.bronzeLight);
  cone(g, 0, 0, 8, 0.58, 0.12, 0.58, 0.2, C.bronzeDark);
  return g;
}

/** The ways from a tile toward its neighbours of the same kind, as (dx, dz) steps. */
export type Ways = readonly (readonly [number, number])[];

/** Half a run from the tile's middle toward `way`, between y0 and y1, `thick` across, as an axis-aligned box. */
function halfRun(g: Geo, [dx, dz]: readonly [number, number], y0: number, y1: number, thick: number, side: number, top: number | null): void {
  const t = thick / 2, x0 = Math.min(0, dx * 0.5), x1 = Math.max(0, dx * 0.5), z0 = Math.min(0, dz * 0.5), z1 = Math.max(0, dz * 0.5);
  g.box([dx ? x0 : -t, y0, dz ? z0 : -t], [dx ? x1 : t, y1, dz ? z1 : t], side, top);
}

/** A lone tile runs east to west, as its sprite stood. */
const orAlone = (ways: Ways): Ways => (ways.length > 0 ? ways : [[1, 0], [-1, 0]]);

/** A fence tile: a post, and two rails toward each neighbouring fence. */
export function fenceShape(ways: Ways): Geo {
  const g = new Geo();
  g.box([-0.07, 0, -0.07], [0.07, 0.78, 0.07], C.wood, C.woodDark);
  for (const way of orAlone(ways)) {
    for (const y of [0.3, 0.56]) halfRun(g, way, y, y + 0.1, 0.07, C.wood, C.wood);
  }
  return g;
}

/** A tile of the quarry's tumbledown shack: a cut-stone footing and weathered planks of uneven height. */
export function shackShape(ways: Ways, rand: () => number): Geo {
  const g = new Geo();
  let tallest = 0;
  for (const way of orAlone(ways)) {
    halfRun(g, way, 0, 0.3, 0.42, C.footing, C.cutPlain);
    const h = 0.95 + rand() * 0.55;
    tallest = Math.max(tallest, h);
    halfRun(g, way, 0.3, h, 0.18, C.planks, C.woodDark);
  }
  g.box([-0.13, 0, -0.13], [0.13, tallest + 0.08, 0.13], C.woodDark, C.woodDark);
  return g;
}

/** A tile of an old ruined wall: stone courses broken off at uneven heights, a stone or two fallen at its foot. */
export function ruinShape(ways: Ways, rand: () => number): Geo {
  const g = new Geo();
  const thick = 0.5, mid = 1.15 + rand() * 0.45;
  g.box([-thick / 2, 0, -thick / 2], [thick / 2, mid, thick / 2], C.ruin, C.ruinTop);
  for (const way of orAlone(ways)) {
    halfRun(g, way, 0, 0.95 + rand() * 0.65, thick, C.ruin, C.ruinTop);
  }
  if (rand() < 0.5) {
    const a = rand() * Math.PI * 2, r = 0.45;
    const stone = new Geo();
    stone.box([-0.15, 0, -0.1], [0.15, 0.16, 0.1], C.ruin, C.ruinTop);
    bake(g, stone, { x: Math.cos(a) * r, y: 0, z: Math.sin(a) * r, yaw: rand() * Math.PI, scale: 1 });
  }
  return g;
}

/** The quarry's mine cart: an iron tub on four wheels, heaped with cut stone, its length along x. */
export function cartShape(rand: () => number): Geo {
  const g = new Geo(), L = 0.6, W = 0.38, y0 = 0.24, y1 = 0.72, t = 0.06;
  g.box([-L, y0, -W], [L, y0 + 0.06, W], C.iron, C.iron, false, C.ironDark);
  g.box([-L, y0, -W], [L, y1, -W + t], C.iron, C.iron);
  g.box([-L, y0, W - t], [L, y1, W], C.iron, C.iron);
  g.box([-L, y0, -W + t], [-L + t, y1, W - t], C.iron, C.iron);
  g.box([L - t, y0, -W + t], [L, y1, W - t], C.iron, C.iron);
  g.box([-L + t, y0, -W + t], [L - t, y1 - 0.08, W - t], C.cutPlain, C.cutPlain);
  for (let i = 0; i < 5; i++) {
    const s = 0.09 + rand() * 0.06, x = (rand() - 0.5) * (L * 2 - 0.3), z = (rand() - 0.5) * (W * 2 - 0.25);
    const lump = new Geo();
    lump.box([-s, 0, -s * 0.8], [s, s * 1.1, s * 0.8], C.cutBlocks, C.cutPlain);
    bake(g, lump, { x, y: y1 - 0.12, z, yaw: rand() * Math.PI, scale: 1 });
  }
  for (const x of [-L * 0.62, L * 0.62]) {
    beam(g, [x, 0.17, -W - 0.06], [x, 0.17, W + 0.06], 0.05, C.ironDark);
    for (const z of [-W - 0.04, W + 0.04]) drum(g, [x, 0.17, z], [0, 0, 1], 0.17, 0.04, 8, C.ironDark, C.iron);
  }
  return g;
}

/** The quarry's treadwheel crane: an A-framed mast with a jib, a stone block hung from it, its jib along +x. */
export function craneShape(): Geo {
  const g = new Geo(), top: V = [0, 4.2, 0];
  g.box([-0.85, 0, -0.14], [0.85, 0.22, 0.14], C.woodDark, C.woodDark);
  g.box([-0.14, 0, -0.75], [0.14, 0.22, 0.75], C.woodDark, C.woodDark);
  const feet: V[] = [[-0.62, 0.2, -0.5], [0.62, 0.2, -0.5], [0.62, 0.2, 0.5], [-0.62, 0.2, 0.5]];
  for (const f of feet) beam(g, f, top, 0.13, C.wood);
  for (const y of [1.15, 2.2, 3.15]) {
    const k = 1 - (y - 0.2) / 4.0;
    for (const z of [-0.5, 0.5]) beam(g, [-0.62 * k, y, z * k], [0.62 * k, y, z * k], 0.08, C.woodDark);
  }
  g.box([-0.14, 4.05, -0.14], [0.14, 4.5, 0.14], C.woodDark, C.woodDark);
  beam(g, [-0.2, 4.35, 0], [1.95, 3.9, 0], 0.13, C.wood);
  beam(g, [-0.15, 4.4, 0], [-1.05, 0.2, 0], 0.03, C.rope, false);
  beam(g, [1.88, 3.88, 0], [1.88, 1.72, 0], 0.03, C.rope, false);
  g.box([1.55, 1.2, -0.28], [2.21, 1.72, 0.28], C.cutBlocks, C.cutPlain, false, C.cutPlain);
  drum(g, [0, 0.66, 0], [0, 0, 1], 0.42, 0.14, 10, C.woodDark, C.wood);
  return g;
}

/** A heap of the quarry's cut-stone blocks, about a tile across. */
export function rubbleShape(rand: () => number): Geo {
  const g = new Geo();
  const stones: [number, number, number][] = [[-0.25, 0, 0.05], [0.18, 0, -0.08], [0.02, 0, 0.3], [-0.08, 0, -0.32], [-0.05, 0.24, 0]];
  for (const [x, y, z] of stones) {
    const w = 0.2 + rand() * 0.14, h = 0.16 + rand() * 0.12, d = 0.14 + rand() * 0.1, s = new Geo();
    s.box([-w, 0, -d], [w, h, d], C.cutBlocks, C.cutPlain);
    bake(g, s, { x: x + (rand() - 0.5) * 0.08, y, z: z + (rand() - 0.5) * 0.08, yaw: rand() * Math.PI, scale: 1 });
  }
  return g;
}
