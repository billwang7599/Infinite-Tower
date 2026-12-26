import { SOLID_CELL as C } from "../../../overworld/solids/atlas.js";
import { bake, beam, Geo, type V } from "../../../overworld/solids/geo.js";
import { grounded, lean, slab } from "./kit.js";

/**
 * A house the lake took, only its roof still out of the water: boarded over `boarded` of its length from the west, bare
 * rafters past that, its chimney still up.
 */
export function drownedRoof(half: { x: number; z: number }, ridgeY: number, boarded: number): () => Geo {
  return () => {
    const g = new Geo(), { x: hx, z: hz } = half, split = -hx + 2 * hx * boarded, slope = Math.hypot(ridgeY, hz);
    for (const side of [-1, 1]) {
      const out: V = [0, hz / slope, (side * ridgeY) / slope];
      g.quad([-hx, 0, side * hz], [split + hx, 0, 0], [0, ridgeY, -side * hz], C.woodDark, out);
      // Boards left past the last whole course.
      g.quad([split, 0, side * hz], [0.55, 0, 0], [0, ridgeY * 0.4, -side * hz * 0.4], C.woodDark, out);
      for (let x = split + 0.3; x <= hx; x += 0.55) beam(g, [x, 0, side * hz * 0.98], [x, ridgeY - 0.05, 0], 0.1, C.wood);
      beam(g, [split, ridgeY * 0.5, side * hz * 0.5], [hx, ridgeY * 0.5, side * hz * 0.5], 0.08, C.wood);
    }
    beam(g, [-hx - 0.12, ridgeY, 0], [hx + 0.05, ridgeY, 0], 0.15, C.wood);
    const gable = new Geo();
    slab(gable, [[-hz * 0.96, 0], [hz * 0.96, 0], [0, ridgeY * 0.96]], -0.03, 0.03, C.planks);
    bake(g, gable, { x: -hx + 0.08, y: 0, z: 0, yaw: Math.PI / 2, scale: 1 });
    const stack = new Geo();
    stack.box([-0.26, 0, -0.26], [0.26, ridgeY + 0.75, 0.26], C.ruin, C.ironDark);
    stack.box([-0.33, ridgeY + 0.52, -0.33], [0.33, ridgeY + 0.66, 0.33], C.ruin, C.ruinTop, false, C.ruinTop);
    bake(g, lean(stack, 0.05, 0.03), { x: -hx * 0.45, y: 0, z: hz * 0.3, yaw: 0, scale: 1 });
    return grounded(lean(g, 0.06, 0));
  };
}

const LANE = { posts: 8, fromX: -4.4, toX: 4.3, half: 0.62, high: 0.95, low: 0.14 };

/** The lane that ran to it: a fence each side going down into the lake, less of each post showing the further out. */
export function drownedLane(rand: () => number): Geo {
  const g = new Geo();
  for (const side of [-1, 1]) {
    let last: { x: number; z: number; y: number } | null = null;
    for (let i = 0; i < LANE.posts; i++) {
      const t = i / (LANE.posts - 1), x = LANE.fromX + (LANE.toX - LANE.fromX) * t, z = 0.5 - t * 1.1 + side * LANE.half;
      const y = LANE.high + (LANE.low - LANE.high) * t + (rand() - 0.5) * 0.08;
      if (i > 1 && rand() < 0.16) { last = null; continue; }
      const post = new Geo();
      post.box([-0.08, 0, -0.08], [0.08, y, 0.08], C.wood, C.woodDark);
      bake(g, lean(post, (rand() - 0.5) * 0.3, (rand() - 0.5) * 0.3), { x, y: 0, z, yaw: 0, scale: 1 });
      // A rail holds between two posts, or has dropped at one end; past the middle they're all under.
      if (last && y > 0.3) {
        const drop = rand() < 0.35 ? 0 : y * 0.72;
        beam(g, [last.x, last.y * 0.72, last.z], [x, Math.max(0.05, drop), z], 0.08, C.wood);
        if (y > 0.55) beam(g, [last.x, last.y * 0.36, last.z], [x, y * 0.36, z], 0.07, C.wood);
      }
      last = { x, z, y };
    }
  }
  return g;
}

/** The churchyard's stones: where each stands, how much of it shows, and whether it's Aurel's dawn disc on a post, or a slab, whole or snapped. */
const STONES = [
  { x: -2, z: 0.45, h: 0.62, kind: "slab" }, { x: -1, z: -0.4, h: 0.4, kind: "snapped" }, { x: 0.05, z: 0.5, h: 0.95, kind: "disc" },
  { x: 1.05, z: -0.3, h: 0.36, kind: "slab" }, { x: 2, z: 0.4, h: 0.55, kind: "snapped" },
] as const;

/** The belfry's churchyard, under water but for the tops of its stones, dark with weed where the lake used to reach. */
export function drownedStones(rand: () => number): Geo {
  const g = new Geo();
  for (const { x, z, h, kind } of STONES) {
    const w = 0.2 + rand() * 0.04, stone = new Geo();
    if (kind === "disc") {
      stone.box([-0.08, 0, -0.07], [0.08, h, 0.07], C.ruin, C.ruinTop);
      const r = 0.27, round = Array.from({ length: 10 }, (_, i): [number, number] => [r * Math.cos((i * Math.PI) / 5), h - r + r * Math.sin((i * Math.PI) / 5)]);
      slab(stone, round, -0.09, 0.09, C.ruin, C.ruinTop);
      stone.box([-0.09, h - r - 0.09, -0.12], [0.09, h - r + 0.09, 0.12], C.bronzeLight);
      stone.box([-0.1, 0, -0.09], [0.1, h * 0.34, 0.09], C.bronzeDark);
    } else {
      const top: [number, number][] = kind === "slab" ? [[w * 0.6, h * 0.95], [0, h], [-w * 0.6, h * 0.95]] : [[w * 0.2, h * 0.78]];
      slab(stone, [[-w, 0], [w, 0], [w, h * 0.7], ...top, [-w, kind === "slab" ? h * 0.7 : h]], -0.07, 0.07, C.ruin, C.ruinTop);
      stone.box([-w - 0.02, 0, -0.09], [w + 0.02, h * 0.4, 0.09], C.bronzeDark);
    }
    bake(g, lean(stone, (rand() - 0.5) * 0.35, (rand() - 0.5) * 0.4), { x, y: 0, z, yaw: (rand() - 0.5) * 0.5, scale: 1 });
  }
  return g;
}
