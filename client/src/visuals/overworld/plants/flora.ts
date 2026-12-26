import { isSolid, regionAt, seededRandom, tileAt, type Rect, type Theme, type TileKind, type WorldMap } from "@infinite-tower/shared";
import { LOOMSEND_FLORA } from "../../regions/loomsend/nature.js";
import { MERE_FLORA } from "../../regions/mere/nature.js";
import { MOOR_FLORA } from "../../regions/moor/nature.js";
import { ORCHARD_FLORA } from "../../regions/orchard/nature.js";
import { landNoise } from "../landNoise.js";
import { propVariant } from "../propVariant.js";
import type { Prop, PropKind } from "../scenery.js";
import type { FloraKind, PlantCost } from "./kinds.js";
import type { PlantSpot } from "./planted.js";
import { goneBy } from "./thinning.js";

/** The old small pictures that plants stand in for: some become a plant where they stood, the rest are the grass. */
const PICTURED: ReadonlySet<PropKind> = new Set(["tuft", "tallGrass", "reeds", "flowers", "mushrooms", "scrub"]);
export const isPlantPicture = (kind: PropKind): boolean => PICTURED.has(kind);

interface Grows {
  kind: FloraKind;
  /** The chance of one on a tile, at its thickest; `drift`: it grows in drifts this many tiles across, none between. */
  chance: number;
  drift?: number;
  size: readonly [number, number];
}
export type Tiles = Partial<Record<TileKind, readonly Grows[]>>;

const MEADOW_GRASS: readonly Grows[] = [
  { kind: "clover", chance: 0.5, drift: 5, size: [0.8, 1.3] }, { kind: "seedGrass", chance: 0.4, drift: 7, size: [0.75, 1] },
  { kind: "flower0", chance: 0.3, drift: 6, size: [0.7, 0.95] }, { kind: "flower1", chance: 0.3, drift: 7, size: [0.7, 0.95] },
  { kind: "flower3", chance: 0.2, drift: 8, size: [0.7, 0.95] },
];
const TOWN_CRACK: readonly Grows[] = [{ kind: "weed", chance: 0.02, size: [0.6, 1.1] }];

/**
 * What else grows in each place, by the ground: a sunny meadow's clover and wildflowers, Mistwood's ferns and
 * mushrooms, the quarry's few dry tufts, Highmere's tidy lawns with weeds in the cracks. Bushes stand only on tiles
 * nobody can walk on (a tree's, a rock's), at the edge of a wood: what looks in the way is.
 */
const GROWS: Record<Theme, Tiles> = {
  "grass-field": {
    grass: MEADOW_GRASS, flowers: [{ kind: "clover", chance: 0.3, size: [0.8, 1.2] }],
    tree: [{ kind: "bush", chance: 0.2, size: [0.75, 1.1] }, { kind: "berryBush", chance: 0.12, size: [0.8, 1.1] }, { kind: "fern", chance: 0.12, size: [0.7, 1] }],
    rock: [{ kind: "fern", chance: 0.35, size: [0.6, 0.85] }, { kind: "flower0", chance: 0.4, size: [0.7, 0.95] }],
    ruinFloor: [{ kind: "weed", chance: 0.3, size: [0.8, 1.4] }],
  },
  kingdom: {
    grass: [{ kind: "clover", chance: 0.2, drift: 5, size: [0.7, 1] }, { kind: "flower0", chance: 0.1, drift: 6, size: [0.6, 0.8] }],
    cobbles: TOWN_CRACK, ruinFloor: [{ kind: "weed", chance: 0.2, size: [0.8, 1.2] }],
  },
  mistwood: {
    grass: [{ kind: "fern", chance: 0.55, drift: 6, size: [0.6, 0.95] }, { kind: "clover", chance: 0.3, drift: 5, size: [0.8, 1.2] }, { kind: "mushroom1", chance: 0.08, drift: 7, size: [0.7, 1.1] }],
    flowers: [{ kind: "fern", chance: 0.25, size: [0.6, 0.9] }],
    tree: [{ kind: "fern", chance: 0.55, size: [0.8, 1.25] }, { kind: "bush", chance: 0.1, size: [0.7, 1] }, { kind: "mushroom2", chance: 0.12, size: [0.8, 1.2] }],
    rock: [{ kind: "fern", chance: 0.8, size: [0.7, 1.05] }], ruinFloor: [{ kind: "weed", chance: 0.3, size: [0.8, 1.3] }],
  },
  quarry: {
    grass: [{ kind: "dryTuft", chance: 0.9, drift: 3, size: [0.6, 1.5] }], flowers: [{ kind: "dryTuft", chance: 0.4, size: [0.8, 1.3] }],
    rock: [{ kind: "dryTuft", chance: 0.6, size: [0.8, 1.3] }], ruinFloor: [{ kind: "dryTuft", chance: 0.2, size: [0.7, 1.1] }],
  },
  orchard: ORCHARD_FLORA,
  mere: MERE_FLORA,
  moor: MOOR_FLORA,
  loomsend: LOOMSEND_FLORA,
};
/** A weed in Highmere mostly grows at the foot of a wall or a house. */
const WALL_FOOT = 7;

/** A planted bed of flowers: clumps of one colour round its middle, `spread` tiles from it. */
const BED = { clumps: 3, spread: 0.2 };

const tileRandom = (x: number, z: number) => seededRandom(57 + x * 7919 + z * 104729);
const WAYS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

/** Every plant in a chunk but its grass, by kind. `pictures`: the small plants its tiles' looks ask for (tiles.ts). */
export function growFlora(map: WorldMap, chunk: Rect, pictures: readonly Prop[], cost: PlantCost["flora"]): Map<FloraKind, PlantSpot[]> {
  const out = new Map<FloraKind, PlantSpot[]>();
  const put = (kind: FloraKind, at: { x: number; y?: number; z: number }, size: number, rand: () => number) => {
    if (rand() > cost.share) return;
    let list = out.get(kind);
    if (!list) out.set(kind, list = []);
    // Its paint is its own: the land's colour is only what a lawn's blades wear.
    list.push({ x: at.x, y: at.y ?? 0, z: at.z, yaw: rand() * Math.PI * 2, wide: size, high: size * (0.88 + rand() * 0.24), land: GREEN, gone: goneBy(rand(), cost.reach) });
  };
  for (const p of pictures) {
    const rand = seededRandom(91 + Math.round(p.x * 64) * 7919 + Math.round(p.z * 64) * 104729);
    if (p.kind === "flowers") {
      const turn = rand() * Math.PI * 2;
      for (let i = 0; i < BED.clumps; i++) {
        const way = turn + (i / BED.clumps) * Math.PI * 2;
        put(`flower${propVariant(p, true)}` as FloraKind, { x: p.x + Math.cos(way) * BED.spread, y: p.y, z: p.z + Math.sin(way) * BED.spread }, 0.85 + rand() * 0.35, rand);
      }
    }
    else if (p.kind === "mushrooms") put(`mushroom${propVariant(p, true)}` as FloraKind, p, 0.8 + rand() * 0.5, rand);
    else if (p.kind === "scrub" && p.y > 0) put("dryTuft", p, 1.1 + rand() * 0.7, rand);
  }
  for (let x = chunk.x; x < chunk.x + chunk.w; x++) {
    for (let z = chunk.z; z < chunk.z + chunk.h; z++) {
      const kind = tileAt(map, x + 0.5, z + 0.5), theme = regionAt(map, x + 0.5, z + 0.5).theme, grows = kind && GROWS[theme][kind];
      if (!grows) continue;
      const rand = tileRandom(x, z), solid = isSolid(map, x + 0.5, z + 0.5);
      // On a solid tile, only where someone could stand beside it: a wood's inside is never seen.
      const open = WAYS.filter(([dx, dz]) => isSolid(map, x + dx + 0.5, z + dz + 0.5) !== solid);
      if (solid && open.length === 0) continue;
      grows.forEach((g, i) => {
        let chance = g.chance;
        if (g.drift) chance *= smooth((landNoise((x + 0.5) / g.drift + 31.7 * i + 5.3, (z + 0.5) / g.drift + 11.9 * i) - 0.5) * 5);
        if (g.kind === "weed" && theme === "kingdom" && open.length > 0) chance *= WALL_FOOT;
        if (rand() >= chance) return;
        const size = g.size[0] + rand() * (g.size[1] - g.size[0]);
        let fx = 0.12 + rand() * 0.76, fz = 0.12 + rand() * 0.76;
        if (open.length > 0 && (solid || g.kind === "weed")) {
          // Round a trunk or a rock, on the side seen; a weed, by its wall.
          const [dx, dz] = open[Math.floor(rand() * open.length)]!, off = g.kind === "weed" && !solid ? 0.42 : 0.3, side = (rand() - 0.5) * 0.5;
          fx = 0.5 + dx * off + dz * side;
          fz = 0.5 + dz * off + dx * side;
        }
        put(g.kind, { x: x + fx, z: z + fz }, size, rand);
      });
    }
  }
  return out;
}

const GREEN = [0.3, 0.42, 0.2] as const;
const smooth = (t: number) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };
