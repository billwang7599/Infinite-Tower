import { SOLID_CELL as C } from "../../overworld/solids/atlas.js";
import { beam, drum, Geo, type V } from "../../overworld/solids/geo.js";
import { apple, barrel, basket, put, wheel } from "./leftParts.js";

type Rand = () => number;

/** A cart's bed with its rails, its load side up, along x. */
export function cartBed(g: Geo, y: number, tilt: number): void {
  const L = 1.05, W = 0.5, up = (x: number) => y + x * tilt;
  for (const z of [-0.375, -0.125, 0.125, 0.375]) beam(g, [-L, up(-L), z], [L, up(L), z], 0.24, C.planks);
  for (const z of [-W, W]) {
    beam(g, [-L, up(-L) + 0.48, z], [L, up(L) + 0.48, z], 0.09, C.wood);
    for (const x of [-L, -L / 2, 0, L / 2, L]) beam(g, [x, up(x), z], [x, up(x) + 0.5, z], 0.08, C.woodDark, false);
  }
}

/** The picking wagon by the east road, one wheel off and its last load spilt. */
export function wagon(rand: Rand): Geo {
  const g = new Geo();
  cartBed(g, 0.62, 0.16);
  wheel(g, 0.35, 0.5, -0.62, 0.5);
  wheel(g, 0.35, 0.5, 0.62, 0.5);
  beam(g, [0.35, 0.5, -0.68], [0.35, 0.5, 0.68], 0.1, C.ironDark);
  beam(g, [-1, 0.45, -0.25], [-1.35, 0.06, -0.3], 0.09, C.wood);
  put(g, barrel(), 0.45, 0.02, 0.4, 0.82, 0.85);
  put(g, basket(rand), -0.35, -0.12, 0.2, 0.68, 0.95);
  put(g, basket(rand, false), -0.8, -0.6, 0.2, 0, 0.9);
  for (let i = 0; i < 12; i++) apple(g, -1.2 + rand() * 1.3, 0, -0.85 + rand() * 0.5, 0.075);
  return g;
}

/** The cart that never made the brook: down by its nose, sunk to the axle, its shafts in the air. */
export function sunkCart(rand: Rand): Geo {
  const g = new Geo(), bed = new Geo();
  cartBed(bed, 0.42, -0.3);
  put(g, bed, 0.15, 0, 0.12);
  wheel(g, 0.1, 0.16, -0.66, 0.6);
  wheel(g, 0.25, 0.16, 0.6, 0.6);
  for (const z of [-0.32, 0.32]) beam(g, [-0.75, 0.85, z], [-1.8, 1.7, z * 0.8], 0.09, C.wood);
  beam(g, [-1.7, 1.62, -0.3], [-1.7, 1.62, 0.3], 0.07, C.woodDark);
  put(g, barrel(true), 1.35, -0.45, 1.1, 0, 0.85);
  for (let i = 0; i < 5; i++) apple(g, 0.9 + rand() * 0.8, 0, 0.1 + rand() * 0.5, 0.07);
  return g;
}

/** What's left of the mill the pond was dug for: its wheel, stopped and leaning in a broken trestle, a millstone by it. */
export function millWheel(): Geo {
  const g = new Geo(), x = -0.35, y = 1.62, r = 1.55;
  for (const z of [-0.3, 0.3]) wheel(g, x, y, z, r, 8, 0.055);
  for (let i = 0; i < 16; i++) {
    if (i === 3 || i === 4 || i === 9) continue; // paddles gone
    const a = (i / 16) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), at = (out: number, z: number): V => [x + c * out, y + s * out, z];
    const n: V = [-s, c, 0], paddle: [V, V] = [[c * 0.42, s * 0.42, 0], [0, 0, 0.64]];
    for (const side of [1, -1]) g.quad(at(r - 0.34, -0.32), ...paddle, C.planks, [n[0] * side, n[1] * side, 0]);
  }
  for (const z of [-0.62, 0.62]) {
    beam(g, [x - 0.75, 0, z], [x, y + 0.12, z], 0.17, C.woodDark);
    beam(g, [x + 0.75, 0, z], [x, y + 0.12, z], 0.17, C.woodDark);
  }
  drum(g, [x, y, 0], [0, 0, 1], 0.13, 0.75, 8, C.wood, C.iron);
  // The millstone, leant on the frame, its eye dark; a second lying broken.
  drum(g, [1.55, 0.5, -0.1], [0.35, 0.2, -1], 0.5, 0.09, 14, C.cutPlain, C.ruinTop);
  drum(g, [1.53, 0.51, -0.15], [0.35, 0.2, -1], 0.11, 0.07, 8, C.ironDark, C.ironDark);
  drum(g, [1.75, 0.09, 0.5], [0, 1, 0], 0.42, 0.08, 14, C.cutPlain, C.ruinTop);
  return g;
}
