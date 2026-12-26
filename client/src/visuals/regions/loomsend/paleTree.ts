import { SOLID_CELL as C } from "../../overworld/solids/atlas.js";
import { bake, cone, Geo, type V } from "../../overworld/solids/geo.js";

/** Tiles. Every tree in the land is this one, turned the same way: somebody made one and copied it. */
export const PALE_TREE = { height: 3.7, reach: 0.86 } as const;
/** How far apart they stand in the woods round the land. */
const RANK_TILES = 1.5;

const LIMB_SIDES = 5;
/** A limb from `a` to `b`, thinning from `r0` to `r1`. */
function limb(g: Geo, a: V, b: V, r0: number, r1: number): void {
  const ring = (at: V, r: number, i: number): V => {
    const turn = (i / LIMB_SIDES) * Math.PI * 2;
    return [at[0] + Math.cos(turn) * r, at[1], at[2] + Math.sin(turn) * r];
  };
  for (let i = 0; i < LIMB_SIDES; i++) {
    const mid = ((i + 0.5) / LIMB_SIDES) * Math.PI * 2;
    g.poly([ring(a, r0, i), ring(a, r0, i + 1), ring(b, r1, i + 1), ring(b, r1, i)], [[0, 0], [0.12, 0], [0.12, 0.6], [0, 0.6]], C.cutPlain, [Math.cos(mid), 0, Math.sin(mid)]);
  }
}

/** `turn`: which way it leaves the trunk (turns from east, northward); `from`, `to`: heights; `out`: how far it reaches. */
const LIMBS = [
  { turn: 0.02, from: 1.25, to: 2.5, out: 0.8 }, { turn: 0.27, from: 1.4, to: 2.7, out: 0.7 }, { turn: 0.5, from: 1.15, to: 2.35, out: 0.82 }, { turn: 0.76, from: 1.5, to: 2.75, out: 0.68 },
  { turn: 0.13, from: 1.95, to: 3.2, out: 0.5 }, { turn: 0.4, from: 2.05, to: 3.3, out: 0.46 }, { turn: 0.64, from: 1.9, to: 3.1, out: 0.52 }, { turn: 0.9, from: 2.1, to: 3.35, out: 0.44 },
] as const;

/** Bare and pale, its limbs all lifted. */
export function paleTree(): Geo {
  const g = new Geo();
  cone(g, 0, 0, 7, 0.25, 0, 0.15, 0.3, C.cutPlain);
  cone(g, 0, 0, 7, 0.15, 0.3, 0.1, 2.1, C.cutPlain);
  limb(g, [0, 2.1, 0], [0.04, PALE_TREE.height, -0.03], 0.1, 0.015);
  for (const { turn, from, to, out } of LIMBS) {
    const along = (t: number, r: number, y: number): V => [Math.cos(t * Math.PI * 2) * r, y, Math.sin(t * Math.PI * 2) * r];
    const elbow = along(turn, out * 0.62, from + (to - from) * 0.4), tip = along(turn, out, to);
    limb(g, [0, from, 0], elbow, 0.075, 0.055);
    limb(g, elbow, tip, 0.055, 0.012);
    for (const s of [-1, 1]) limb(g, elbow, along(turn + s * 0.09, out * 0.92, to - 0.25), 0.036, 0.01);
  }
  return g;
}

/** A stretch of wood `w` by `h` tiles, its trees in ranks. */
export function paleRanks(w: number, h: number): Geo {
  const g = new Geo(), tree = paleTree(), across = Math.floor(w / RANK_TILES), deep = Math.floor(h / RANK_TILES);
  for (let i = 0; i < across; i++) {
    for (let k = 0; k < deep; k++) {
      bake(g, tree, { x: (i - (across - 1) / 2) * RANK_TILES, y: 0, z: (k - (deep - 1) / 2) * RANK_TILES, yaw: 0, scale: 1 });
    }
  }
  return g;
}
