import type { TileKind } from "@infinite-tower/shared";
import { patchAt } from "../../overworld/paint/field.js";
import { hash2, smoothstep } from "../../overworld/paint/noise.js";
import { hexOf, mixRgb, RAMPS, rgbOf, type Ramp } from "../palette.js";
import type { GroundSpot } from "./grounds.js";
import type { StoneHit } from "./stones.js";

/**
 * Highmere's paving as a designed floor, not one even grid: what a point of it is laid as, from the tiles round it.
 * - a kerb of long cool-grey stones where the paving meets a street or a wall, so road, plaza and kerb read apart;
 * - round a fountain, stones laid in rings out to a band of the kerb's stone, a worn walk just outside it;
 * - in the open courses, a stone here and there of another quarry's stone (cooler grey, or a warmer, darker one).
 * Each tile's surroundings are looked up once (per chunk's kindAt) and kept, so a point costs a few sums.
 */
export type Laid =
  | { part: "kerb"; hit: StoneHit }
  | { part: "ring"; hit: StoneHit; wear: number }
  | { part: "band"; hit: StoneHit }
  | { part: "open"; wear: number };

export const PLAZA = {
  /** How far in from the paving's edge its kerb runs, tiles. */
  kerb: 0.34,
  /** The fountain's rings: from its rim out to the band, each ring this deep, stones about this long. */
  ringFrom: 3.0, ringTo: 5.4, ringDepth: 0.6, ringStone: 0.75,
  /** The band of kerb stone round the rings, and the worn walk just outside it. */
  band: 0.36, walk: 1.1,
} as const;

/** Grounds that are part of the paved floor: the kerb runs only where the paving meets anything else. */
const FLOOR: ReadonlySet<TileKind | null> = new Set<TileKind | null>(["paving", "fountain", "statue", "lamp", "tree", "pad"]);

interface TileLayout { open: [boolean, boolean, boolean, boolean]; corners: [boolean, boolean, boolean, boolean]; fountain: { x: number; z: number } | null }

const layouts = new WeakMap<GroundSpot["kindAt"], Map<number, TileLayout>>();
const fountainsNear = new WeakMap<GroundSpot["kindAt"], Map<number, readonly { x: number; z: number }[]>>();
/** Fountains are looked for once per block of tiles this wide, as far round it as a fountain's whole can lie. */
const BLOCK = 8, FOUNTAIN_REACH = 11, RINGS_REACH = 9;

/** The middle of every fountain near a block of tiles: its tiles found, joined where they touch, and averaged. */
function fountainsOf(kindAt: GroundSpot["kindAt"], tx: number, tz: number): readonly { x: number; z: number }[] {
  let cache = fountainsNear.get(kindAt);
  if (!cache) fountainsNear.set(kindAt, cache = new Map());
  const bx = Math.floor(tx / BLOCK), bz = Math.floor(tz / BLOCK), key = bx * 65536 + bz, kept = cache.get(key);
  if (kept) return kept;
  const tiles = new Set<number>();
  for (let z = bz * BLOCK - FOUNTAIN_REACH; z < (bz + 1) * BLOCK + FOUNTAIN_REACH; z++) {
    for (let x = bx * BLOCK - FOUNTAIN_REACH; x < (bx + 1) * BLOCK + FOUNTAIN_REACH; x++) {
      if (kindAt(x, z) === "fountain") tiles.add(x * 65536 + z);
    }
  }
  const found: { x: number; z: number }[] = [];
  for (const start of tiles) {
    let sx = 0, sz = 0, n = 0;
    const todo = [start];
    tiles.delete(start);
    while (todo.length > 0) {
      const t = todo.pop()!, x = Math.round(t / 65536), z = t - x * 65536;
      sx += x + 0.5; sz += z + 0.5; n++;
      for (const next of [t + 65536, t - 65536, t + 1, t - 1]) if (tiles.delete(next)) todo.push(next);
    }
    found.push({ x: sx / n, z: sz / n });
  }
  cache.set(key, found);
  return found;
}

function layoutOf(at: GroundSpot): TileLayout {
  let cache = layouts.get(at.kindAt);
  if (!cache) layouts.set(at.kindAt, cache = new Map());
  const key = at.tx * 65536 + at.tz, kept = cache.get(key);
  if (kept) return kept;
  const street = (dx: number, dz: number) => !FLOOR.has(at.kindAt(at.tx + dx, at.tz + dz));
  // West, east, south (z - 1), north (z + 1); then the corners SW, SE, NW, NE.
  const open: TileLayout["open"] = [street(-1, 0), street(1, 0), street(0, -1), street(0, 1)];
  const corners: TileLayout["corners"] = [street(-1, -1), street(1, -1), street(-1, 1), street(1, 1)];
  let fountain: TileLayout["fountain"] = null, best = RINGS_REACH;
  for (const f of fountainsOf(at.kindAt, at.tx, at.tz)) {
    const d = Math.hypot(f.x - at.tx - 0.5, f.z - at.tz - 0.5);
    if (d < best) { best = d; fountain = f; }
  }
  const layout = { open, corners, fountain };
  cache.set(key, layout);
  return layout;
}

const OPEN: Laid = { part: "open", wear: 0 };
let lastKindAt: GroundSpot["kindAt"] | null = null, lastKey = NaN, last: TileLayout | null = null;

/** What the paving at (u, v) is laid as (u east, v south, as the grounds' points; at.tx/tz its tile). */
export function laidAt(u: number, v: number, at: GroundSpot): Laid {
  // Points come tile by tile, so the last tile's layout is usually this one's.
  const key = at.tx * 65536 + at.tz;
  if (at.kindAt !== lastKindAt || key !== lastKey) { last = layoutOf(at); lastKindAt = at.kindAt; lastKey = key; }
  const layout = last!, wz = -v, fx = u - at.tx, fz = wz - at.tz;
  // The kerb: the nearest street edge or corner of this tile.
  const open = layout.open, corners = layout.corners;
  let edge = Infinity, along = 0;
  if (open[0] && fx < edge) { edge = fx; along = wz; }
  if (open[1] && 1 - fx < edge) { edge = 1 - fx; along = wz; }
  if (open[2] && fz < edge) { edge = fz; along = u; }
  if (open[3] && 1 - fz < edge) { edge = 1 - fz; along = u; }
  if (edge >= PLAZA.kerb && (corners[0] || corners[1] || corners[2] || corners[3])) {
    for (let c = 0; c < 4; c++) {
      if (!corners[c]) continue;
      const d = Math.max(Math.abs(fx - (c & 1)), Math.abs(fz - (c >> 1)));
      if (d < edge) { edge = d; along = u + wz; }
    }
  }
  if (edge < PLAZA.kerb) {
    // Long stones laid along the edge, about a tile and a half each.
    const run = along / 1.4, k = Math.floor(run), f = run - k;
    const inside = Math.min(PLAZA.kerb - edge, f * 1.4, (1 - f) * 1.4, edge + 0.08);
    return { part: "kerb", hit: { id: hash2(k, Math.floor(u * 0.1 + wz * 0.1), 81), inside, edgeY: edge < PLAZA.kerb / 2 ? 1 : -1 } };
  }
  const f = layout.fountain;
  if (!f) return OPEN;
  const dx = u - f.x, dz = wz - f.z, r = Math.hypot(dx, dz);
  if (r < PLAZA.ringFrom - 0.2) return OPEN;
  if (r < PLAZA.ringTo) {
    const ring = Math.floor((r - PLAZA.ringFrom) / PLAZA.ringDepth), r0 = PLAZA.ringFrom + ring * PLAZA.ringDepth;
    const mid = r0 + PLAZA.ringDepth / 2, count = Math.max(8, Math.round((Math.PI * 2 * mid) / PLAZA.ringStone));
    const turn = (Math.atan2(dz, dx) / (Math.PI * 2) + 1 + hash2(ring, 3, 82) / count) % 1;
    const k = Math.floor(turn * count), arc = (turn * count - k) * (Math.PI * 2 * r) / count, len = (Math.PI * 2 * r) / count;
    const inside = Math.min(r - r0, r0 + PLAZA.ringDepth - r, arc, len - arc);
    return { part: "ring", hit: { id: hash2(ring, k, 83), inside, edgeY: r - r0 < PLAZA.ringDepth / 2 ? 1 : -1 }, wear: 0 };
  }
  if (r < PLAZA.ringTo + PLAZA.band) {
    const len = 1.2, a = Math.atan2(dz, dx) * r, k = Math.floor(a / len), g = a - k * len;
    const inside = Math.min(r - PLAZA.ringTo, PLAZA.ringTo + PLAZA.band - r, g, len - g);
    return { part: "band", hit: { id: hash2(k, 5, 84), inside, edgeY: r - PLAZA.ringTo < PLAZA.band / 2 ? 1 : -1 } };
  }
  const out = r - PLAZA.ringTo - PLAZA.band;
  if (out >= PLAZA.walk * 1.6) return OPEN;
  const wear = (1 - smoothstep(0, PLAZA.walk, Math.abs(out - PLAZA.walk * 0.55))) * (0.6 + patchAt(u * 0.5, v * 0.5) * 0.4);
  return { part: "open", wear };
}

/** Another quarry's stone, a little way from the plaza's own: a cooler grey, a warmer buff. */
const blend = (a: Ramp, b: Ramp, k: number): Ramp => ({
  light: hexOf(mixRgb(rgbOf(a.light), rgbOf(b.light), k)),
  mid: hexOf(mixRgb(rgbOf(a.mid), rgbOf(b.mid), k)),
  shade: hexOf(mixRgb(rgbOf(a.shade), rgbOf(b.shade), k)),
});
const COOL = blend(RAMPS.paleStone, RAMPS.castleStone, 0.55), WARM = blend(RAMPS.paleStone, RAMPS.earth, 0.3);

/** The stone a cut stone of the open courses is cut from: mostly the plaza's, now and then another quarry's. */
export function quarryOf(id: number): { ramp: Ramp; lift: number } {
  const pick = hash2(Math.floor(id * 9973), 1, 85);
  if (pick < 0.06) return { ramp: COOL, lift: 0.05 };
  if (pick < 0.1) return { ramp: WARM, lift: 0 };
  return { ramp: RAMPS.paleStone, lift: 0 };
}
