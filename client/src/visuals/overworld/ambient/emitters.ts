/**
 * Where the world's warm lights and smoke come from, read once from the map: campfires, lamp posts, the forge,
 * chimneys and summoning pads; and which of them are near enough to be given particles.
 */
import { chunksNear, tileAt, type Vec2, type Vec3, type WorldMap } from "@infinite-tower/shared";
import { chimneyTops } from "../buildings.js";
import { houseLedges } from "../town.js";

export interface Emitters {
  campfires: Vec3[];
  /** Lantern hearts on lamp posts. */
  lamps: Vec3[];
  /** One per forge tile, at its hearth's height. */
  forges: Vec3[];
  chimneys: Vec3[];
  pads: Vec3[];
}

/** Heights (tiles) of what glows or smokes, matching how they're built (buildings.ts, terrain.ts). */
export const EMITTER_Y = { campfire: 0.35, lantern: 2.42, forge: 0.85, pad: 0.05 } as const;

export function emittersOf(map: WorldMap, pads: readonly Vec2[] = []): Emitters {
  const lamps: Vec3[] = [], forges: Vec3[] = [];
  const { bounds: b } = map;
  for (let x = b.x; x < b.x + b.w; x++) {
    for (let z = b.z; z < b.z + b.h; z++) {
      const kind = tileAt(map, x + 0.5, z + 0.5);
      if (kind === "lamp") lamps.push({ x: x + 0.5, y: EMITTER_Y.lantern, z: z + 0.5 });
      else if (kind === "forge") forges.push({ x: x + 0.5, y: EMITTER_Y.forge, z: z + 0.5 });
    }
  }
  const chimneys: Vec3[] = [];
  for (const chunk of chunksNear(b, 0, 0, Infinity)) {
    for (const ledge of houseLedges(map, chunk)) for (const [x, y, z] of chimneyTops(ledge)) chimneys.push({ x, y, z });
  }
  return {
    campfires: map.campfires.map((c) => ({ x: c.x, y: EMITTER_Y.campfire, z: c.z })),
    lamps, forges, chimneys,
    pads: pads.map((p) => ({ x: p.x, y: EMITTER_Y.pad, z: p.z })),
  };
}

/**
 * The emitters of the map now held, read again whenever it changes: a new map, or chunks arriving into (or dropped
 * from) the same one (`revision`, modes/overworld/held.ts). Read only once, a chunk that landed after the first
 * frame (the plaza's lamps, say) never got its effects. `isNewMap` tells the last change was a whole new map.
 */
export function emitterCache() {
  let map: WorldMap | null = null, revision = -1, emitters: Emitters | null = null, fresh = false;
  return {
    get(now: WorldMap & { pads?: readonly Vec2[] }, nowRevision: number): Emitters {
      if (emitters && now === map && nowRevision === revision) return emitters;
      fresh = now !== map;
      map = now;
      revision = nowRevision;
      return emitters = emittersOf(now, now.pads ?? []);
    },
    isNewMap: () => fresh,
  };
}

/**
 * The indices of the `count` spots nearest `focus` on the ground, nearest first, into `out` (reused); spots past
 * `maxTiles` are left out. Returns how many were written.
 */
export function nearestInto(spots: readonly Vec3[], focus: Vec2, count: number, maxTiles: number, out: number[]): number {
  out.length = 0;
  for (let i = 0; i < spots.length; i++) {
    const s = spots[i]!, d = Math.hypot(s.x - focus.x, s.z - focus.z);
    if (d > maxTiles) continue;
    let k = out.length;
    if (k >= count && d >= dist(spots[out[k - 1]!]!, focus)) continue;
    if (k < count) out.push(i);
    else k = count - 1;
    while (k > 0 && dist(spots[out[k - 1]!]!, focus) > d) { out[k] = out[k - 1]!; k--; }
    out[k] = i;
  }
  return out.length;
}

const dist = (s: Vec3, f: Vec2) => Math.hypot(s.x - f.x, s.z - f.z);
