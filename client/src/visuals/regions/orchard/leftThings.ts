import { SOLID_CELL as C } from "../../overworld/solids/atlas.js";
import { beam, drum, Geo, type V } from "../../overworld/solids/geo.js";
import type { Landmark } from "../../overworld/solids/landmarks.js";
import { apple, barrel, basket, coil, put } from "./leftParts.js";
import { millWheel, sunkCart, wagon } from "./wrecks.js";

type Rand = () => number;

/** One post of the orchard's old gate: a stone pier with a stone apple on it, the arch's first stones still springing
 * toward the other. `toward`: which way that is. */
const gatePost = (toward: 1 | -1) => (): Geo => {
  const g = new Geo();
  g.box([-0.48, 0, -0.48], [0.48, 0.35, 0.48], C.footing, C.cutPlain);
  g.box([-0.36, 0.35, -0.36], [0.36, 2.7, 0.36], C.ruin, C.ruinTop);
  g.box([-0.46, 2.7, -0.46], [0.46, 2.9, 0.46], C.cutPlain, C.cutPlain, false, C.cutPlain);
  const broken = toward > 0 ? 3 : 1;
  for (let i = 0; i < broken; i++) g.box([Math.min(0, toward * (0.3 + i * 0.2)), 2.05 + i * 0.22, -0.26], [Math.max(0, toward * (0.45 + i * 0.2)), 2.27 + i * 0.22, 0.26], C.cutBlocks, C.cutPlain, false, C.cutPlain);
  // The apple, in stone.
  for (const [y, r, half] of [[3.02, 0.2, 0.12], [3.22, 0.3, 0.14], [3.42, 0.22, 0.08]] as const) drum(g, [0, y, 0], [0, 1, 0], r, half, 10, C.cutPlain, C.cutPlain);
  beam(g, [0, 3.48, 0], [0.08, 3.72, 0], 0.07, C.cutPlain);
  // What's left of its leaf, hung by one hinge.
  if (toward < 0) {
    for (const x of [-0.42, -0.62, -0.82]) beam(g, [x, 0.02, -0.4], [x - 0.04, 1.45 - (x + 0.42) * -0.5, -0.4], 0.09, C.woodDark);
    beam(g, [-0.3, 0.95, -0.4], [-0.88, 0.7, -0.4], 0.08, C.wood);
  }
  return g;
};

/** A picker's ladder leant up into the tree north of it, and the basket under it. */
function ladder(rand: Rand): Geo {
  const g = new Geo(), foot = (s: number): V => [s * 0.26, 0, -0.5], head = (s: number): V => [s * 0.17, 2.9, 0.6];
  for (const s of [-1, 1]) beam(g, foot(s), head(s), 0.09, C.wood);
  for (let i = 1; i < 9; i++) {
    if (i === 6) continue; // one rung gone
    const k = i / 9.2, w = 0.26 - 0.09 * k;
    beam(g, [-w, 2.9 * k, -0.5 + 1.1 * k], [w, 2.9 * k, -0.5 + 1.1 * k], 0.07, C.woodDark, false);
  }
  put(g, basket(rand), 0.55, -0.35, 0.4);
  return g;
}

function baskets(rand: Rand): Geo {
  const g = new Geo();
  put(g, basket(rand), -0.3, 0.2, 0.2, 0, 1.1);
  put(g, basket(rand), 0.35, 0.3, 1.3);
  put(g, basket(rand, false), 0.15, -0.35, 0, 0, 0.9);
  for (let i = 0; i < 8; i++) apple(g, -0.7 + rand() * 1.4, 0, -0.75 + rand() * 0.35, 0.07);
  return g;
}

function barrels(rand: Rand): Geo {
  const g = new Geo();
  put(g, barrel(), -0.55, 0.15, 0.3);
  put(g, barrel(), 0.3, 0.22, 1);
  put(g, barrel(), -0.12, 0.2, 0.7, 0.95, 0.94);
  put(g, barrel(true), 0.6, -0.4, 0.25, 0, 0.9);
  put(g, basket(rand), -0.75, -0.45, 0.2, 0, 0.9);
  return g;
}

/** A swing over the millpond, on a dead limb somebody propped up for it. */
function swing(): Geo {
  const g = new Geo();
  beam(g, [0.3, 0, 0], [0.18, 1.5, 0], 0.34, C.woodDark);
  beam(g, [0.18, 1.42, 0], [-0.12, 2.75, 0], 0.26, C.woodDark);
  beam(g, [0.05, 2.1, 0], [-0.85, 2.72, 0], 0.17, C.woodDark);
  beam(g, [-0.12, 2.7, 0], [0.2, 3.3, 0.15], 0.13, C.woodDark);
  beam(g, [0.12, 2.0, 0], [0.6, 2.6, -0.2], 0.1, C.woodDark);
  for (const z of [-0.24, 0.24]) beam(g, [-0.72, 2.62, z * 0.4], [-0.62, 0.62, z], 0.045, C.rope, false);
  beam(g, [-0.62, 0.6, -0.36], [-0.62, 0.6, 0.36], 0.17, C.planks);
  return g;
}

/** A nursery bed: a low stone edge round dark earth, and grafted whips tied to their stakes, two of them dead. */
function bed(rand: Rand): Geo {
  const g = new Geo();
  g.box([-2.5, 0, -0.48], [2.5, 0.26, 0.48], C.ruin, C.ruinTop);
  g.box([-2.32, 0.26, -0.32], [2.32, 0.31, 0.32], C.sacking, C.sacking);
  for (let i = 0; i < 6; i++) {
    const x = -2 + i * 0.8, lean = (rand() - 0.5) * 0.2, dead = i === 2 || rand() < 0.15, h = dead ? 0.8 : 1.35 + rand() * 0.35;
    beam(g, [x + 0.12, 0.3, 0.05], [x + 0.12, 1.25, 0.05], 0.06, C.wood);
    beam(g, [x, 0.3, 0], [x + lean, h, 0], 0.055, C.woodDark);
    drum(g, [x + 0.08 + lean * 0.4, 0.95, 0.03], [0, 1, 0], 0.09, 0.03, 6, C.rope, C.rope);
    if (dead) continue;
    for (let k = 0; k < 4; k++) {
      const a = k * 2.2 + rand(), y = h - 0.05 - k * 0.17, d = 0.2 + k * 0.05, twig: V = [x + lean + Math.cos(a) * d, y + 0.16, Math.sin(a) * d];
      beam(g, [x + lean * (y / h), y, 0], twig, 0.035, C.woodDark, false);
      if (k % 2 === 0) apple(g, twig[0], twig[1] - 0.12, twig[2], 0.055);
    }
  }
  return g;
}

/** The scarecrow of the far rows: a crossed pole in a sack coat, a sack for a head and somebody's old hat. Nobody. */
function scarecrow(): Geo {
  const g = new Geo();
  beam(g, [0, 0, 0], [0.08, 1.75, 0], 0.11, C.woodDark);
  beam(g, [-0.82, 1.18, 0], [0.88, 1.38, 0], 0.09, C.wood);
  // The coat, hanging wide and ragged from the crossbar.
  const from = g.pos.length;
  g.box([-0.3, 0.62, -0.13], [0.36, 1.42, 0.13], C.sacking, C.sacking, false, C.sacking);
  for (const s of [-1, 1]) beam(g, [0.04 + s * 0.28, 1.3 + s * 0.04, 0], [0.04 + s * 0.68, 1.22 + s * 0.08, 0], 0.22, C.sacking);
  for (const [x, y] of [[-0.24, 0.42], [-0.02, 0.5], [0.22, 0.36]] as const) beam(g, [x, 0.66, -0.02], [x, y, -0.02], 0.17, C.sacking);
  for (let k = from; k < g.pos.length; k += 3) g.pos[k]! += (g.pos[k + 1]! - 1) * 0.05;
  drum(g, [0.09, 1.72, 0], [0, 1, 0], 0.19, 0.19, 9, C.rope, C.rope);
  drum(g, [0.1, 1.92, 0], [0.12, 1, 0.05], 0.36, 0.025, 12, C.woodDark, C.woodDark);
  drum(g, [0.12, 2.04, 0.01], [0.12, 1, 0.05], 0.2, 0.12, 10, C.woodDark, C.woodDark);
  for (const s of [-1, 1]) beam(g, [0.04 + s * 0.7, 1.25 + s * 0.09, 0], [0.04 + s * 0.86, 1.05 + s * 0.09, -0.04], 0.09, C.rope);
  coil(g, -0.4, 0, 0.35, 0.18);
  return g;
}

/** Straw bee skeps on their bench, one tipped over: the orchard's bees went when its people did. */
function skeps(): Geo {
  const g = new Geo();
  beam(g, [-0.98, 0.42, 0], [0.98, 0.42, 0], 0.13, C.planks);
  beam(g, [-0.98, 0.42, 0.24], [0.98, 0.42, 0.24], 0.13, C.planks);
  for (const x of [-0.8, 0, 0.8]) beam(g, [x, 0, 0.12], [x, 0.4, 0.12], 0.14, C.woodDark);
  const skep = (tipped: boolean): Geo => {
    const s = new Geo();
    for (const [r, y] of [[0.3, 0.06], [0.32, 0.17], [0.3, 0.28], [0.25, 0.39], [0.17, 0.48], [0.08, 0.55]] as const) {
      if (tipped) drum(s, [y - 0.28, 0.32, 0], [1, 0, 0], r, 0.06, 10, C.rope, C.rope);
      else drum(s, [0, y, 0], [0, 1, 0], r, 0.06, 10, C.rope, C.rope);
    }
    if (!tipped) s.box([-0.07, 0.02, -0.335], [0.07, 0.11, -0.3], C.ironDark, C.ironDark);
    return s;
  };
  put(g, skep(false), -0.62, 0.12, 0.1, 0.48);
  put(g, skep(false), 0.1, 0.12, -0.1, 0.48);
  put(g, skep(true), 0.62, -0.35, 0.7);
  return g;
}

/** `shape` with nothing under the ground and nothing further than a third of a tile past the tiles it stands on. */
function fitted(landmark: Landmark): Landmark {
  const { rect, shape } = landmark, x = rect.w / 2 + 0.36, z = rect.h / 2 + 0.36;
  return {
    ...landmark,
    shape: (rand) => {
      const g = shape(rand), { pos } = g;
      const most = (from: number) => pos.reduce((m, p, k) => (k % 3 === from ? Math.max(m, Math.abs(p)) : m), 0);
      const kx = Math.min(1, x / most(0)), kz = Math.min(1, z / most(2));
      for (let k = 0; k < pos.length; k += 3) {
        pos[k]! *= kx;
        pos[k + 1] = Math.max(0, pos[k + 1]!);
        pos[k + 2]! *= kz;
      }
      return g;
    },
  };
}

const BED = { w: 5, h: 1 };
/** By where they lie: each stands on its own `K` tiles of the map. */
const THINGS: readonly Landmark[] = [
  { rect: { x: 5, z: 17, w: 1, h: 1 }, heightTiles: 3.6, shape: gatePost(1) },
  { rect: { x: 9, z: 17, w: 1, h: 1 }, heightTiles: 3.6, shape: gatePost(-1) },
  { rect: { x: -16, z: 9, w: 1, h: 1 }, heightTiles: 2.9, shape: ladder },
  { rect: { x: -16, z: 3, w: 1, h: 1 }, heightTiles: 0.7, shape: baskets },
  { rect: { x: -5, z: 0, w: 2, h: 1 }, heightTiles: 1.9, shape: barrels },
  { rect: { x: 15, z: 0, w: 2, h: 1 }, heightTiles: 1.6, shape: wagon },
  { rect: { x: -16, z: -4, w: 3, h: 1 }, heightTiles: 1.8, shape: sunkCart },
  { rect: { x: -5, z: -4, w: 4, h: 1 }, heightTiles: 3.3, shape: millWheel },
  { rect: { x: 9, z: -7, w: 1, h: 1 }, heightTiles: 3.3, shape: swing },
  { rect: { x: 11, z: 9, ...BED }, heightTiles: 1.7, shape: bed },
  { rect: { x: 11, z: 7, ...BED }, heightTiles: 1.7, shape: bed },
  { rect: { x: 11, z: 5, ...BED }, heightTiles: 1.7, shape: bed },
  { rect: { x: -16, z: -15, w: 2, h: 1 }, heightTiles: 1.1, shape: skeps },
  { rect: { x: 16, z: -12, w: 1, h: 1 }, heightTiles: 2.2, shape: scarecrow },
];
export const LEFT_THINGS: readonly Landmark[] = THINGS.map(fitted);
