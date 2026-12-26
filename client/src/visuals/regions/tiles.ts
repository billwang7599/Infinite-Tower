import { seededRandom, tileAt, TILES, type Rect, type TileKind, type WorldMap } from "@infinite-tower/shared";
import { PX_PER_TILE } from "../../gfx/grid.js";
import type { Pen } from "../overworld/props.js";
import type { Prop, PropKind } from "../overworld/scenery.js";
import type { GrowthLook } from "../overworld/plants/lawn.js";
import type { BladeLook } from "./blades.js";
import { finishGround, finishTile } from "./groundFinish.js";

/** Plants drawn at the ground's own pixel size: never scaled, so their pixels stay the ground's. */
const PIXEL_TRUE = new Set<PropKind>(["tuft", "flowers", "tallGrass", "reeds", "mushrooms", "chips", "scrub"]);

/** `same(dx, dy)`: the neighbour that way (+dy is south) looks the same. */
export type GroundPaint = (
  pen: Pen, x: number, y: number, rand: () => number, same: (dx: number, dy: number) => boolean,
) => void;

export interface TileLook {
  ground: GroundPaint;
  /** `count` a tile (under 1: the chance of one), each `scale` give or take 15%. */
  props?: { kinds: PropKind[]; count: number; scale: number };
  /** The pixel look's standing grass blades (on tiers that draw them). */
  blades?: BladeLook;
  /** The smooth look's grass (overworld/plants/). */
  growth?: GrowthLook;
}

export type TileLooks = Record<TileKind, TileLook>;

interface Tile { x: number; z: number; kind: TileKind }

function eachTile(map: WorldMap, chunk: Rect, visit: (t: Tile) => void): void {
  for (let z = chunk.z + chunk.h - 1; z >= chunk.z; z--) {
    for (let x = chunk.x; x < chunk.x + chunk.w; x++) {
      const kind = tileAt(map, x + 0.5, z + 0.5);
      if (kind) visit({ x, z, kind });
    }
  }
}

const tileRandom = (t: { x: number; z: number }, salt: number) => seededRandom(salt + t.x * 7919 + t.z * 104729);

export type LooksAt = (x: number, z: number) => TileLooks;

const BORROWS_GROUND = new Set<TileKind>(["lamp"]);

export function groundKind(map: WorldMap, x: number, z: number): TileKind | null {
  const kind = tileAt(map, x + 0.5, z + 0.5);
  if (!kind || !BORROWS_GROUND.has(kind)) return kind;
  const counts = new Map<TileKind, number>();
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
    const k = tileAt(map, x + dx + 0.5, z + dz + 0.5);
    if (k && !TILES[k].solid) counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? kind;
}

export function* paintGround(pen: Pen, map: WorldMap, chunk: Rect, looksAt: LooksAt): Generator<void, void> {
  const north = chunk.z + chunk.h;
  let row = -1;
  for (const t of tilesOf(map, chunk)) {
    if (row >= 0 && t.z !== row) yield;
    row = t.z;
    const ground = looksAt(t.x, t.z)[groundKind(map, t.x, t.z) ?? t.kind].ground;
    const same = (dx: number, dy: number) => {
      const x = t.x + dx, z = t.z - dy, next = groundKind(map, x, z);
      return next === null || looksAt(x, z)[next].ground === ground;
    };
    ground(pen, (t.x - chunk.x) * PX_PER_TILE, (north - 1 - t.z) * PX_PER_TILE, tileRandom(t, 1), same);
  }
}

function tilesOf(map: WorldMap, chunk: Rect): Tile[] {
  const tiles: Tile[] = [];
  eachTile(map, chunk, (t) => tiles.push(t));
  return tiles;
}

export function tileProps(map: WorldMap, chunk: Rect, looksAt: LooksAt): Prop[] {
  const props: Prop[] = [];
  eachTile(map, chunk, (t) => {
    const spec = looksAt(t.x, t.z)[t.kind].props;
    if (!spec) return;
    const rand = tileRandom(t, 2);
    const count = spec.count >= 1 ? spec.count : rand() < spec.count ? 1 : 0;
    const across = Math.ceil(Math.sqrt(count)), spread = count > 1 ? 0.7 : 0.2;
    for (let i = 0; i < count; i++) {
      const kind = spec.kinds[Math.floor(rand() * spec.kinds.length)]!;
      const x = t.x + (i % across + (1 - spread) / 2 + rand() * spread) / across;
      const z = t.z + (Math.floor(i / across) + (1 - spread) / 2 + rand() * spread) / across;
      const scale = spec.scale * (0.85 + rand() * 0.3);
      props.push({ kind, x, y: 0, z, scale: PIXEL_TRUE.has(kind) ? 1 : scale });
    }
  });
  return props;
}

/** The painted chunk finished (groundFinish.ts): soft edges, ambient occlusion and bounce, read back off the canvas. */
export function* finishChunkGround(
  ctx: CanvasRenderingContext2D, map: WorldMap, chunk: Rect, looksAt: LooksAt,
): Generator<void, void> {
  const w = chunk.w * PX_PER_TILE, h = chunk.h * PX_PER_TILE, north = chunk.z + chunk.h;
  const image = ctx.getImageData(0, 0, w, h);
  const tile = (i: number, j: number) => {
    const x = chunk.x + i, z = north - 1 - j, kind = groundKind(map, x, z);
    const look = kind ? looksAt(x, z)[kind] : null;
    return finishTile(tileAt(map, x + 0.5, z + 0.5), look?.ground ?? null, !!look?.blades && !look.blades.tall);
  };
  yield* finishGround(image.data, chunk.w, chunk.h, tile, { x: chunk.x * PX_PER_TILE, y: -north * PX_PER_TILE });
  ctx.putImageData(image, 0, 0);
}
