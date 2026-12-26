import { SOLID_CELL as C } from "../../../overworld/solids/atlas.js";
import { bake, beam, cone, Geo, type V } from "../../../overworld/solids/geo.js";
import { lean, slab } from "./kit.js";

const SHAFT = { half: 0.95, upperHalf: 0.84, ledgeY: 3.1, louvreY: 5.8, pierY: 7.6, roofY: 9.1 };
/** How far it leans, west and a touch north, in tiles a tile up. */
const LEAN = { east: -0.13, north: 0.03 };

function ledge(g: Geo, half: number, y: number, h: number): void {
  g.box([-half, y, -half], [half, y + h, half], C.ruin, C.ruinTop, false, C.ruinTop);
}

/** The drowned belfry's tower: out in the lake past its nave, leaning, its door's arch almost under, the dawn bell still hung. */
export function belfryTower(rand: () => number): Geo {
  const g = new Geo(), { half, upperHalf: up, ledgeY, louvreY, pierY, roofY } = SHAFT;
  // Dark with weed to where the lake has stood higher.
  g.box([-half - 0.03, 0, -half - 0.03], [half + 0.03, 0.34, half + 0.03], C.bronzeDark, C.ruinTop);
  g.box([-half, 0.3, -half], [half, ledgeY, half], C.ruin);
  ledge(g, half + 0.1, ledgeY, 0.2);
  g.box([-up, ledgeY + 0.2, -up], [up, louvreY, up], C.ruin);
  ledge(g, up + 0.12, louvreY, 0.2);
  // The door's arch and the stair's slits, on the side the causeway passes and the side the pad sees.
  for (const [z0, z1] of [[-half - 0.05, -half], [half, half + 0.05]] as const) {
    slab(g, [[-0.45, 0], [0.45, 0], [0.4, 0.45], [0.2, 0.72], [0, 0.82], [-0.2, 0.72], [-0.4, 0.45]], z0, z1, C.ironDark);
    slab(g, [[-0.09, 1.7], [0.09, 1.7], [0.09, 2.35], [0, 2.5], [-0.09, 2.35]], z0, z1, C.ironDark);
  }
  for (const [z0, z1] of [[-up - 0.04, -up], [up, up + 0.04]] as const) {
    slab(g, [[-0.09, 4.1], [0.09, 4.1], [0.09, 4.8], [0, 4.95], [-0.09, 4.8]], z0, z1, C.ironDark);
  }
  // Four piers round the bell; the south-east one broken off, and the arches it carried with it.
  const topY = louvreY + 0.2, p = up - 0.17;
  for (const [x, z, y] of [[-p, -p, pierY], [-p, p, pierY], [p, p, pierY], [p, -p, 6.75]] as const) {
    g.box([x - 0.19, topY, z - 0.19], [x + 0.19, y, z + 0.19], C.ruin, C.ruinTop);
  }
  for (const flip of [1, -1]) {
    slab(g, [[-p, pierY], [-p, 7.05], [-p + 0.3 * flip + 0.1, 7.45], [0.1, pierY]], p - 0.14, p + 0.14, C.ruin);
  }
  slab(g, [[p, pierY], [p, 7.05], [p - 0.4, 7.45], [0, pierY]], p - 0.14, p + 0.14, C.ruin);
  g.box([-up - 0.08, pierY, p - 0.24], [up + 0.08, pierY + 0.18, up + 0.08], C.ruin, C.ruinTop, false, C.ruinTop);
  g.box([-up - 0.08, pierY, -up - 0.08], [-p + 0.24, pierY + 0.18, p], C.ruin, C.ruinTop, false, C.ruinTop);
  // What's left of its cap: rafters to the point, boards only on the weather side.
  const tip: V = [0, roofY, 0], capY = pierY + 0.18;
  for (const [x, z] of [[-up, -up], [-up, up], [up, up]] as const) beam(g, [x, capY, z], tip, 0.12, C.woodDark);
  g.poly([[-up, capY, -up], [-up, capY, up], [-0.12, roofY - 0.2, 0.1], [-0.12, roofY - 0.2, -0.1]], [[0, 0], [0.85, 0], [0.5, 0.8], [0.4, 0.8]], C.planks, [-1, 0.6, 0]);
  g.poly([[-up, capY, up], [0.1, capY, up], [0, roofY - 0.5, 0.25], [-0.15, roofY - 0.2, 0.12]], [[0, 0], [0.5, 0], [0.45, 0.6], [0.4, 0.8]], C.planks, [0, 0.6, 1]);
  bell(g, 7.32);
  lean(g, LEAN.east, LEAN.north);
  // Fallen stones at its foot, awash.
  for (const [x, z] of [[1.35, -1.1], [1.6, 0.2], [0.7, -1.5], [-1.3, -1.35], [1.2, 1.3]] as const) {
    const s = 0.16 + rand() * 0.14, stone = new Geo();
    stone.box([-s * 1.3, 0, -s], [s * 1.3, s * 1.1, s], C.ruin, C.ruinTop);
    bake(g, stone, { x, y: 0, z, yaw: rand() * Math.PI, scale: 1 });
  }
  return g;
}

/** Hung from its headstock at `y`. */
function bell(g: Geo, y: number): void {
  beam(g, [-0.7, y, 0], [0.75, y, 0], 0.17, C.woodDark);
  for (const z of [-0.67, 0.67]) beam(g, [-0.67, y + 0.02, z], [-0.67, y + 0.02, z * 0.05], 0.13, C.woodDark);
  cone(g, 0, 0, 12, 0.54, y - 1.08, 0.46, y - 0.95, C.bronzeLight);
  cone(g, 0, 0, 12, 0.46, y - 0.95, 0.27, y - 0.38, C.bronze);
  cone(g, 0, 0, 12, 0.27, y - 0.38, 0.06, y - 0.16, C.bronzeLight);
  g.box([-0.06, y - 0.2, -0.06], [0.06, y, 0.06], C.ironDark);
  cone(g, 0, 0, 8, 0.09, y - 1.24, 0.05, y - 1.0, C.ironDark);
}

/** The nave's north gable: three lancets with nothing behind them but the lake, its east shoulder fallen. */
export function belfryGable(rand: () => number): Geo {
  const g = new Geo(), z = 0.26;
  const wall = (outline: readonly (readonly [number, number])[]) => slab(g, outline, -z, z, C.ruin, C.ruinTop);
  wall([[-2.5, 0], [2.5, 0], [2.5, 0.95], [-2.5, 0.95]]);
  for (const [x0, x1, y] of [[-2.5, -1.7, 3], [-1.05, -0.42, 3], [0.42, 1.05, 3], [1.7, 2.5, 2.1]] as const) wall([[x0, 0.95], [x1, 0.95], [x1, y], [x0, y]]);
  for (const [a, b, spring, tip] of [[-1.7, -1.05, 2.1, 2.75], [-0.42, 0.42, 2.45, 3.35], [1.05, 1.7, 2.1, 2.75]] as const) {
    const mid = (a + b) / 2;
    wall([[a, spring], [mid, tip], [a, tip]]);
    if (a < 1) wall([[b, spring], [b, tip], [mid, tip]]);
    // A sill, and a slim mullion's stump.
    g.box([a - 0.04, 0.95, -z - 0.05], [b + 0.04, 1.04, z + 0.05], C.ruinTop, C.ruinTop);
  }
  wall([[-2.5, 3], [-1.7, 3], [-1.7, 3.6], [-2.5, 3.1]]);
  wall([[-1.7, 2.75], [-1.05, 2.75], [-1.05, 4.05], [-1.7, 3.6]]);
  wall([[-1.05, 3], [-0.42, 3], [-0.42, 4.5], [-1.05, 4.05]]);
  wall([[-0.42, 3.35], [0.42, 3.35], [0.35, 4.3], [0, 4.8], [-0.42, 4.5]]);
  wall([[0.42, 3], [1.05, 3], [0.95, 3.4], [0.42, 3.9]]);
  g.box([-2.62, 0, -0.42], [-2.2, 2.2, 0.42], C.ruin, C.ruinTop);
  g.box([2.2, 0, -0.42], [2.62, 1.3, 0.42], C.ruin, C.ruinTop);
  for (let i = 0; i < 4; i++) {
    const s = 0.12 + rand() * 0.1, stone = new Geo();
    stone.box([-s * 1.4, 0, -s], [s * 1.4, s * 1.2, s], C.ruin, C.ruinTop);
    bake(g, stone, { x: 0.8 + rand() * 1.3, y: 0, z: -0.5 - rand() * 0.15, yaw: rand() * 0.6, scale: 1 });
  }
  return g;
}
