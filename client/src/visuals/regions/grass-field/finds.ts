import { SOLID_CELL as C } from "../../overworld/solids/atlas.js";
import { beam, drum, Geo } from "../../overworld/solids/geo.js";
import { stone } from "../moor/stones.js";
import { grounded } from "../mere/built/kit.js";
import { barrel, put, wheel } from "../orchard/leftParts.js";
import { cartBed } from "../orchard/wrecks.js";

type Rand = () => number;

/** A traveller's cart down on one corner, a wheel off and leant on its side, a barrel rolled out of it. */
export function brokenCart(): Geo {
  const g = new Geo(), bed = new Geo();
  cartBed(bed, 0.5, -0.24);
  put(g, bed, 0.1, 0.1, 0, 0, 0.92);
  wheel(g, -0.45, 0.48, 0.68, 0.48);
  wheel(g, -0.3, 0.46, -0.72, 0.46);
  for (const z of [-0.2, 0.36]) beam(g, [-0.8, 0.72, z], [-1.35, 1.3, z], 0.08, C.wood);
  put(g, barrel(true), 0.85, -0.42, 0.5, 0, 0.8);
  return grounded(g);
}

/** A cold fire: a ring of stones round black logs and ash, a half-burnt lean-to fallen in behind it. */
export function burntCamp(rand: Rand): Geo {
  const g = new Geo(), x = 0.1, z = -0.4, r = 0.66;
  g.disc(x, z, 14, r, 0.03, C.ironDark);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + (rand() - 0.5) * 0.15;
    stone(g, rand, { at: [x + Math.cos(a) * r, 0.1, z + Math.sin(a) * r * 0.9], half: [0.17, 0.13, 0.14], yaw: -a, side: C.iron, top: C.iron });
  }
  for (const [ax, az, bx, bz, y] of [[-0.42, -0.15, 0.4, 0.2, 0.09], [-0.3, 0.28, 0.32, -0.3, 0.17], [0.05, -0.42, -0.05, 0.36, 0.25]] as const) {
    beam(g, [x + ax, y, z + az], [x + bx, y + 0.06, z + bz], 0.13, C.ironDark);
  }
  // The lean-to: one post up, the ridge pole down on the other, its hide in rags.
  beam(g, [-1.05, 0, 0.75], [-1, 1.25, 0.72], 0.1, C.woodDark);
  beam(g, [-1.02, 1.2, 0.72], [0.95, 0.12, 0.82], 0.09, C.ironDark);
  for (const [t, drop] of [[0.06, 0.95], [0.2, 0.7], [0.34, 0.82], [0.48, 0.4]] as const) {
    const px = -1.02 + 1.97 * t, py = 1.2 - 1.08 * t, low = Math.max(0.02, py - drop);
    g.quad([px, py, 0.73], [0.26, -0.14, 0.01], [0.03, low - py, -0.42 * drop], C.sacking, [0, 0.4, -0.9], true);
  }
  // A bedroll, still strapped.
  drum(g, [-0.98, 0.17, -0.35], [0.25, 0, 1], 0.17, 0.4, 9, C.sacking, C.rope);
  for (const k of [-0.2, 0.2]) drum(g, [-0.98 + k * 0.25, 0.17, -0.35 + k], [0.25, 0, 1], 0.185, 0.03, 9, C.woodDark, C.woodDark);
  return grounded(g);
}
