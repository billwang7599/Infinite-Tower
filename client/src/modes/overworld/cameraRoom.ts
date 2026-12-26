/**
 * How the overworld's camera makes room for itself when something big (a house, a city wall, a quarry's cliff) stands
 * between it and the walker, as other games' do: it comes in along its own line and stops in front of the thing. With
 * too little room there it rises too, just as far as it takes, over the walker's head or past the thing's top. Right
 * under something too tall to look over, it hangs over them, kept out of the wall by `shiftTiles`. Under a gate's arch
 * it looks through. The view itself turns down far less than the camera rises (viewPitch).
 *
 * Seen from the side, along the way the camera looks, each solid is a step: how far out from the walker it starts and
 * ends, and how high it is. So the room is worked out exactly, with no rays cast and nothing searched for.
 */
import { clamp, WALKER_RADIUS, type Rect, type Vec2 } from "@infinite-tower/shared";
import { CAMERA_DISTANCE } from "./facing.js";
import type { Orbit } from "./lens.js";

const DEG = Math.PI / 180;

export const ROOM = {
  /** As near as it comes on its own, level with the walker's head and over it: from above they look smaller. */
  nearTiles: 2.2,
  nearAboveTiles: 4.5,
  /** As high as it rises on its own. */
  maxPitchRad: 80 * DEG,
  /**
   * What has to be in sight past a thing it looks over: from low, the walker from the waist up; from `groundFromRad`
   * on, from the knees up, or with this much more room before it the ground this far in front of their feet too, so
   * it's seen what they stand on. And this far either side.
   */
  waistTiles: 0.7,
  kneeTiles: 0.25,
  groundTiles: 0.35,
  groundRoomTiles: 1.2,
  waistToRad: 15 * DEG,
  groundFromRad: 45 * DEG,
  halfWidthTiles: 0.25,
  /** Kept between the eye and a face it stops in front of, so the near plane never cuts into it. */
  marginTiles: 0.3,
  /** As far as an eave reaches over someone who stands against the wall. */
  eaveTiles: 0.35,
  /** Risen this much to look over something, it has come in all the way. */
  fullLiftRad: 25 * DEG,
  /** Risen, the view turns down only so far that the walker stands this far under its middle. */
  viewOffRad: 17 * DEG,
  /** Tilted lower than this by the player, the view turns down less still: looking up at the sky is theirs to choose. */
  skyFromRad: 16 * DEG,
} as const;

/** A block the camera can't see through, up to its top, from the ground or (a gate's arch) from `bottomY`. */
export interface Solid { rect: Rect; topY: number; bottomY?: number }

export interface CameraRoom {
  /** The least the camera may be over the walker, as an angle; `-Infinity` with nothing in the way. */
  pitchRad: number;
  /** The furthest out it may be. */
  distanceTiles: number;
  /** How far in it is moved toward the walker's far side, along the ground. */
  shiftTiles: number;
}

/** Further than the camera ever is (lens.ts). */
export const FREE_TILES = 2 * CAMERA_DISTANCE.maxTiles;
export const CLEAR: CameraRoom = { pitchRad: -Infinity, distanceTiles: FREE_TILES, shiftTiles: 0 };

const smoothstep = (t: number) => t * t * (3 - 2 * t);
const share = (from: number, to: number, x: number) => smoothstep(clamp((x - from) / (to - from), 0, 1));

export const nearFor = (pitchRad: number): number =>
  ROOM.nearTiles + (ROOM.nearAboveTiles - ROOM.nearTiles) * share(25 * DEG, ROOM.maxPitchRad, pitchRad);

/** The view's angle for a camera that has risen to `orbitRad` when the player asked for `wishRad`. */
export const viewPitch = (wishRad: number, orbitRad: number): number =>
  Math.max(wishRad, orbitRad - ROOM.viewOffRad - 2 * Math.max(0, ROOM.skyFromRad - wishRad));

/**
 * From where to where along the unit way (dx, dz) from (x, z) the rect lies, or null: it's missed, behind, or all round
 * (x, z). It may start a little behind them (they're under a roof's eave); an arch they stand under is never missed.
 */
function spanOf({ rect: { x: rx, z: rz, w, h }, bottomY }: Solid, x: number, z: number, dx: number, dz: number) {
  let from = -Infinity, to = Infinity;
  for (const [at, d, lo, hi] of [[x, dx, rx, rx + w], [z, dz, rz, rz + h]] as const) {
    if (Math.abs(d) < 1e-9) {
      if (at <= lo || at >= hi) return null;
      continue;
    }
    from = Math.max(from, Math.min((lo - at) / d, (hi - at) / d));
    to = Math.min(to, Math.max((lo - at) / d, (hi - at) / d));
  }
  return from < to && to > 0 && (from > -ROOM.eaveTiles || bottomY !== undefined) ? { from, to } : null;
}

interface Point { out: number; up: number }

/** The point that has to be in sight past something `start` away: how far out from the walker, and how high. */
export function seenPoint(start: number, pitchRad: number): Point {
  const ground = share(ROOM.waistToRad, ROOM.groundFromRad, pitchRad);
  const room = clamp((start - WALKER_RADIUS) / ROOM.groundRoomTiles, 0, 1) * ground;
  const up = ROOM.waistTiles + (ROOM.kneeTiles - ROOM.waistTiles) * ground;
  return { out: ROOM.groundTiles * room, up: up * (1 - room) };
}

/** The pitch at which the slope from `p` up to an eye `dist` out is `slope`. */
const pitchFor = (p: Point, slope: number, dist: number, pivotY: number) =>
  Math.atan(slope) + Math.asin(clamp((p.up - pivotY - slope * p.out) / (dist * Math.hypot(1, slope)), -1, 1));

/** The least pitch from `fromRad` up at which the camera, as near as it comes, is no further out than `room`. */
function pitchWithin(room: number, fromRad: number, distanceTiles: number): number {
  const out = (rad: number) => Math.min(nearFor(rad), distanceTiles) * Math.cos(rad);
  let lo = Math.max(fromRad, 0), hi = Math.PI / 2;
  if (out(lo) <= room) return fromRad;
  for (let i = 0; i < 20; i++) {
    const mid = (lo + hi) / 2;
    if (out(mid) <= room) hi = mid; else lo = mid;
  }
  return hi;
}

/** A solid in the way: the room before it, the point to be seen past it, the slope just over its top, and the pitch for it. */
interface Step { room: number; seen: Point; slope: number; overRad: number }

/** What an arch lets by: nothing if the line to the eye goes under it, else the room before it (null: too little). */
function underArch(from: number, to: number, bottomY: number, wish: Orbit, reach: number): number | null | "clear" {
  const headroom = bottomY - ROOM.marginTiles - wish.pivotTiles, rise = Math.tan(Math.max(wish.pitchRad, 0));
  if (Math.min(to, reach) * rise <= headroom) return "clear";
  const room = Math.max(from - ROOM.marginTiles, headroom / rise);
  return room >= nearFor(wish.pitchRad) * Math.cos(wish.pitchRad) ? room : null;
}

/** The way out from the walker toward the camera is `out`, a unit way on the ground. */
export function cameraRoom(solids: readonly Solid[], feet: Vec2, out: Vec2, wish: Orbit): CameraRoom {
  const reach = wish.distanceTiles * Math.cos(wish.pitchRad), { pivotTiles: pivotY } = wish;
  const eyeY = pivotY + wish.distanceTiles * Math.sin(wish.pitchRad);
  const steps: Step[] = [];
  let ahead = Infinity;
  for (const solid of solids) {
    const { topY, bottomY } = solid;
    if (topY <= ROOM.kneeTiles) continue;
    let start = Infinity, end = -Infinity;
    for (const side of [-ROOM.halfWidthTiles, 0, ROOM.halfWidthTiles]) {
      const span = spanOf(solid, feet.x + out.z * side, feet.z - out.x * side, out.x, out.z);
      if (span) { start = Math.min(start, span.from); end = Math.max(end, span.to); }
    }
    if (start >= reach) continue;
    const seen = seenPoint(start, wish.pitchRad), slope = (topY - seen.up) / Math.max(start - seen.out, 0.02);
    if (slope <= (eyeY - seen.up) / (reach - seen.out)) continue;
    if (bottomY !== undefined) {
      const room = underArch(start, end, bottomY, wish, reach);
      if (room === "clear") continue;
      if (room !== null) { ahead = Math.min(ahead, room); continue; }
      // Under it, with too steep a view to look out from below: it opens round them instead (visuals hole.ts).
      if (start <= -ROOM.eaveTiles) continue;
    }
    const room = start - Math.min(ROOM.marginTiles, Math.max(0.05, start / 2));
    const overRad = Math.max(...[nearFor(ROOM.maxPitchRad), wish.distanceTiles].map((d) => pitchFor(seen, slope, d, pivotY)));
    steps.push({ room, seen, slope, overRad });
  }
  const arch = ahead / Math.cos(wish.pitchRad);
  if (steps.length === 0) return ahead === Infinity ? CLEAR : { ...CLEAR, distanceTiles: Math.min(FREE_TILES, arch) };

  // Past each: over its top, or in front of it with the camera no nearer than it comes, whichever is the lower.
  const wanted = Math.max(...steps.map((s) => Math.min(s.overRad, pitchWithin(s.room, wish.pitchRad, wish.distanceTiles))));
  const pitchRad = clamp(wanted, wish.pitchRad, Math.max(wish.pitchRad, ROOM.maxPitchRad));
  const cos = Math.cos(pitchRad), near = Math.min(nearFor(pitchRad), wish.distanceTiles);
  const lift = smoothstep(clamp((pitchRad - wish.pitchRad) / ROOM.fullLiftRad, 0, 1));
  const pulled = pitchRad > wish.pitchRad ? wish.distanceTiles * (near / wish.distanceTiles) ** lift : FREE_TILES;
  const under = steps.filter((s) => s.overRad > pitchRad + 1e-6);
  const distanceTiles = Math.max(near, Math.min(pulled, arch, ...under.map((s) => s.room / cos)));
  const along = distanceTiles * cos, risenY = pivotY + distanceTiles * Math.sin(pitchRad);
  const shiftTiles = Math.max(0, ...under.map((s) =>
    Math.min(along - s.room, along - s.seen.out - (risenY - s.seen.up) / s.slope)));
  return { pitchRad, distanceTiles, shiftTiles };
}

/** How much further on than they have got from the camera's focus, which trails them, the walker is looked for. */
const LEAD = 2.5;

/**
 * The room for a walker on their way: where the camera's focus is, where they are, and where they'll soon be, whichever
 * is the tightest, so it has already come in by the time a wall would hide them.
 */
export function roomAhead(
  solids: readonly Solid[], focus: Vec2, walker: Vec2, out: Vec2, wish: Orbit,
): CameraRoom {
  const dx = walker.x - focus.x, dz = walker.z - focus.z;
  if (Math.hypot(dx, dz) < 1e-3) return cameraRoom(solids, walker, out, wish);
  const rooms = [0, 1, 1 + LEAD / 2, 1 + LEAD]
    .map((k) => cameraRoom(solids, { x: focus.x + dx * k, z: focus.z + dz * k }, out, wish));
  return tightest(rooms);
}

/** What suits them all: as high, as near and as far in as any of them needs. */
export const tightest = (rooms: readonly CameraRoom[]): CameraRoom => ({
  pitchRad: Math.max(...rooms.map((r) => r.pitchRad)),
  distanceTiles: Math.min(...rooms.map((r) => r.distanceTiles)),
  shiftTiles: Math.max(...rooms.map((r) => r.shiftTiles)),
});
