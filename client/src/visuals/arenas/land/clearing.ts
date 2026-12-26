/**
 * The land with a fight's ring cleared out of it: whatever stands in it, or would be left cut in half at its edge,
 * goes whole, and the ground nearest by lies there instead. A new map; the world's own is never touched.
 */
import {
  chunksNear, distToRect, regionAt, tileAt, TILES, type Rect, type TileKind, type Vec2, type WorldMap,
} from "@infinite-tower/shared";
import { chunkScenery, type Ledge, type Scenery } from "../../overworld/scenery.js";
import { landmarksIn, type PlacedLandmark } from "../../overworld/solids/landmarks.js";
import { houseLedges, middleIn } from "../../overworld/town.js";

export interface Cleared {
  map: WorldMap;
  /** The parts of a chunk whose ground looks otherwise than it does in the world. */
  otherwise(chunk: Rect): Rect[];
  scenery(chunk: Rect): Scenery;
  landmarks(chunk: Rect): PlacedLandmark[];
}

/** One thing over many tiles: it stays or goes whole. */
const WHOLE: ReadonlySet<TileKind> = new Set<TileKind>([
  "fountain", "statue", "forge", "foodStall", "potionStall", "changerStall", "butcherStall", "cart", "crane", "lamp",
]);
/** Ground that isn't laid down again: it means something where it is. */
const ONLY_THERE: ReadonlySet<TileKind> = new Set<TileKind>(["bridge", "pad", "tallGrass"]);
/** A tree's crown reaches this much further than its trunk (tiles). */
const CROWN_TILES = 1.4;
/** What a tile is shows on the ground this far round it (a path's ragged edge, a wall's shade). */
const SHOWS_TILES = 2;
/** Whether a fire is still drawn by a ring cleared `radius` tiles wide. */
export const fireStays = (at: Vec2, fire: Vec2, radius: number): boolean => Math.hypot(fire.x - at.x, fire.z - at.z) > radius + 1;

/** The ground is painted again in squares this wide. */
const PART_TILES = 4;
const FILL_REACH_TILES = 14;

export function clearing(world: WorldMap, at: Vec2, radius: number): Cleared {
  const touches = (r: Rect) => distToRect(r, at.x, at.z) < radius;
  const kindAt = (x: number, z: number) => tileAt(world, x + 0.5, z + 0.5);
  const gone = new Set<string>(), key = (x: number, z: number) => `${x},${z}`;
  const take = (r: Rect) => { for (let x = r.x; x < r.x + r.w; x++) for (let z = r.z; z < r.z + r.h; z++) gone.add(key(x, z)); };
  const reach = Math.ceil(radius + CROWN_TILES), x0 = Math.floor(at.x) - reach, z0 = Math.floor(at.z) - reach, side = 2 * reach + 1;

  for (let x = x0; x < x0 + side; x++) {
    for (let z = z0; z < z0 + side; z++) {
      const kind = kindAt(x, z);
      if (!kind || gone.has(key(x, z))) continue;
      const far = distToRect({ x, z, w: 1, h: 1 }, at.x, at.z);
      if (far >= radius + (kind === "tree" ? CROWN_TILES : 0)) continue;
      if (WHOLE.has(kind)) for (const t of run(kindAt, x, z, kind)) gone.add(t);
      else if (kind !== "house" && (TILES[kind].solid || ONLY_THERE.has(kind))) gone.add(key(x, z));
    }
  }
  // A house stands by where its middle is, so those a chunk's width off can still reach in.
  const lots = chunksNear(world.bounds, at.x, at.z, radius + 8).flatMap((c) => houseLedges(world, c)).filter((l) => touches(l.rect));
  for (const l of lots) take(l.rect);
  const taken = landmarksIn(world).filter((l) => touches(l.block.rect)).map((l) => l.block.rect);
  for (const r of taken) take(r);

  const map: WorldMap = {
    ...world, tiles: laid(world, gone), campfires: world.campfires.filter((c) => fireStays(at, c, radius)),
  };
  const cells = [...gone].map((k) => { const [x, z] = k.split(",").map(Number); return { x: x!, z: z! }; });
  const stays = (l: Ledge) => l.topY === 0 && l.look === undefined || !touches(l.rect);
  return {
    map,
    otherwise(chunk) {
      const parts: Rect[] = [];
      for (let x = chunk.x; x < chunk.x + chunk.w; x += PART_TILES) {
        for (let z = chunk.z; z < chunk.z + chunk.h; z += PART_TILES) {
          const part = { x, z, w: PART_TILES, h: PART_TILES };
          if (cells.some((c) => c.x >= x - SHOWS_TILES && c.x < x + PART_TILES + SHOWS_TILES
            && c.z >= z - SHOWS_TILES && c.z < z + PART_TILES + SHOWS_TILES)) parts.push(part);
        }
      }
      return parts;
    },
    scenery(chunk) {
      const { ledges, props } = chunkScenery(map, chunk, houseLedges(world, chunk));
      return { ledges: ledges.filter((l) => stays(l)), props };
    },
    landmarks: (chunk) => landmarksIn(world).filter(({ block }) => middleIn(block.rect, chunk) && !touches(block.rect)),
  };
}

function run(kindAt: (x: number, z: number) => TileKind | null, x: number, z: number, kind: TileKind): Set<string> {
  const block = new Set([`${x},${z}`]), todo = [[x, z] as const];
  while (todo.length > 0) {
    const [tx, tz] = todo.pop()!;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const k = `${tx + dx},${tz + dz}`;
      if (block.has(k) || kindAt(tx + dx, tz + dz) !== kind) continue;
      block.add(k);
      todo.push([tx + dx, tz + dz]);
    }
  }
  return block;
}

/** The rows with each gone tile the ground nearest it. */
function laid(world: WorldMap, gone: ReadonlySet<string>): string[] {
  const rows = [...world.tiles], { bounds } = world, cells = new Map<number, string[]>();
  for (const k of gone) {
    const [x, z] = k.split(",").map(Number) as [number, number], r = bounds.z + bounds.h - 1 - z;
    if (rows[r] === undefined) continue;
    let row = cells.get(r);
    if (!row) cells.set(r, row = [...rows[r]!]);
    row[x - bounds.x] = TILES[groundNear(world, x, z)].char;
  }
  for (const [r, row] of cells) rows[r] = row.join("");
  return rows;
}

const RINGS: readonly (readonly [number, number])[] = Array.from({ length: (2 * FILL_REACH_TILES + 1) ** 2 }, (_, i) =>
  [i % (2 * FILL_REACH_TILES + 1) - FILL_REACH_TILES, Math.floor(i / (2 * FILL_REACH_TILES + 1)) - FILL_REACH_TILES] as const)
  .sort((a, b) => Math.hypot(...a) - Math.hypot(...b));

function groundNear(world: WorldMap, x: number, z: number): TileKind {
  const own = tileAt(world, x + 0.5, z + 0.5), theme = regionAt(world, x + 0.5, z + 0.5).theme;
  if (own === "tallGrass" || own === "tree") return "grass";
  for (const [dx, dz] of RINGS) {
    const kind = tileAt(world, x + dx + 0.5, z + dz + 0.5);
    if (!kind || TILES[kind].solid || ONLY_THERE.has(kind)) continue;
    if (regionAt(world, x + dx + 0.5, z + dz + 0.5).theme === theme) return kind;
  }
  return "grass";
}

