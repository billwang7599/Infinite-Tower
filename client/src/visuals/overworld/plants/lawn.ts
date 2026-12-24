import { regionAt, seededRandom, tileAt, type Rect, type Theme, type WorldMap } from "@infinite-tower/shared";
import type { Rgb } from "../../regions/palette.js";
import type { GroundSpot } from "../../regions/smooth/grounds.js";
import { SMOOTH_GROUND_SETS } from "../../regions/smooth/themes.js";
import type { LooksAt } from "../../regions/tiles.js";
import { bareKeep, distToBare, driftHeight, driftShare, standHeight, standKeep } from "../drifts.js";
import { GROUND_LOOKS } from "../groundMaterial.js";
import { landPatch } from "../landNoise.js";
import { CLOSE_TILES, type PlantCost, type StandKind } from "./kinds.js";
import type { PlantSpot } from "./planted.js";
import { goneBy, type Reach } from "./thinning.js";

/** What grows on a kind of tile in the smooth look: a lawn, or a stand of tall grass. */
export interface GrowthLook {
  kind: "lawn" | StandKind;
  /** The tallest it grows, tiles. */
  heightTiles: number;
  /** × the tier's patches a tile. */
  density: number;
}

/** A chunk's grass: its lawn, more of it for close by (by cell), and its tall grass by kind. */
export interface Growth {
  lawn: PlantSpot[];
  close: { cell: Rect; spots: PlantSpot[] }[];
  stands: Map<StandKind, PlantSpot[]>;
}

const tileRandom = (x: number, z: number) => seededRandom(9 + x * 7919 + z * 104729);
/** Bare ground within this many tiles thins a lawn. */
const BARE_REACH = 1;
/** Each patch's height, × its look's tallest. */
const HEIGHT_RANGE = [0.62, 1] as const;

/** The ground's own colour at a spot, as it's painted there and patched by its shader: grass grown there wears it. */
export function landColour(theme: Theme, x: number, z: number): Rgb {
  const c = SMOOTH_GROUND_SETS[theme].grass(x, -z, NOWHERE), k = 1 + GROUND_LOOKS[theme].patch * (2 * landPatch(x, z) - 1);
  return [c[0] * k, c[1] * k, c[2] * k];
}
// Grass is painted by where it is alone, never by its tile.
const NOWHERE: GroundSpot = { tx: 0, tz: 0, kindAt: () => null, theme: "grass-field" };

/**
 * A chunk's grass, a few columns at a time, yielding between, so building one never holds a frame. A lawn covers its
 * tiles, thicker and taller in drifts, and thins out toward a path, water or the pad; a stand of tall grass is dense,
 * a little ragged at its edge, and never leaves its own tiles. Seeded by tile: a chunk built again grows the same.
 */
export function* growGrass(map: WorldMap, chunk: Rect, looksAt: LooksAt, cost: PlantCost): Generator<void, Growth> {
  const out: Growth = { lawn: [], close: [], stands: new Map() }, cells = new Map<string, PlantSpot[]>();
  const growthAt = (x: number, z: number): GrowthLook | undefined => {
    const kind = tileAt(map, x + 0.5, z + 0.5);
    return kind ? looksAt(x, z)[kind].growth : undefined;
  };
  for (let x = chunk.x; x < chunk.x + chunk.w; x++) {
    for (let z = chunk.z; z < chunk.z + chunk.h; z++) {
      const look = growthAt(x, z);
      if (!look) continue;
      const rand = tileRandom(x, z), lawn = look.kind === "lawn", theme = regionAt(map, x + 0.5, z + 0.5).theme;
      const bare: number[] = [];
      for (let dz = -BARE_REACH; dz <= BARE_REACH; dz++) {
        for (let dx = -BARE_REACH; dx <= BARE_REACH; dx++) {
          if (!dx && !dz) continue;
          const n = growthAt(x + dx, z + dz);
          if (lawn ? !n : !n || n.kind === "lawn") bare.push(x + dx, z + dz);
        }
      }
      const patches = (perTile: number, reach: Reach, into: PlantSpot[]) => {
        const many = perTile * look.density, count = Math.floor(many) + (rand() < many % 1 ? 1 : 0);
        for (let i = 0; i < count; i++) {
          const fx = rand(), fz = rand(), yaw = rand() * Math.PI * 2, h = rand(), keep = rand(), rank = rand();
          const px = x + fx, pz = z + fz, inside = distToBare(px, pz, bare);
          const share = lawn ? bareKeep(inside) * driftShare(px, pz) : standKeep(inside);
          if (keep > share) continue;
          const tall = lawn ? driftHeight(px, pz) * (0.55 + 0.45 * bareKeep(inside)) : standHeight(inside);
          into.push({
            x: px, y: 0, z: pz, yaw, wide: lawn ? Math.min(1, 0.35 + inside * 1.2) : 1,
            high: look.heightTiles * tall * (HEIGHT_RANGE[0] + (HEIGHT_RANGE[1] - HEIGHT_RANGE[0]) * h),
            land: landColour(theme, px, pz), gone: goneBy(rank, reach),
          });
        }
      };
      if (look.kind !== "lawn") {
        let stand = out.stands.get(look.kind);
        if (!stand) out.stands.set(look.kind, stand = []);
        patches(cost.stand.perTile, cost.stand.reach, stand);
        continue;
      }
      patches(cost.lawn.perTile, cost.lawn.reach, out.lawn);
      if (!cost.close) continue;
      const cx = Math.floor((x - chunk.x) / CLOSE_TILES), cz = Math.floor((z - chunk.z) / CLOSE_TILES), key = `${cx},${cz}`;
      let close = cells.get(key);
      if (!close) {
        cells.set(key, close = []);
        out.close.push({ cell: { x: chunk.x + cx * CLOSE_TILES, z: chunk.z + cz * CLOSE_TILES, w: CLOSE_TILES, h: CLOSE_TILES }, spots: close });
      }
      patches(cost.close.perTile, cost.close.reach, close);
    }
    if ((x - chunk.x) % 2 === 1) yield;
  }
  return out;
}
