/**
 * How the overworld's camera makes room for itself when something big (a house, a city wall, a quarry's cliff) stands
 * between it and the walker, as other games' do: it comes in. In front of the thing if there's room there; if not, it
 * comes in as near as `nearTiles` and rises just as far as it takes to look down past the thing at them. Right under
 * something too tall to look over, it hangs over them, moved out from the wall by `shiftTiles`.
 *
 * Seen from the side, along the way the camera looks, each solid is a step: how far out from the walker it starts, and
 * how high it is. So the room is worked out exactly, with no rays cast and nothing searched for.
 */
import { clamp, WALKER_RADIUS, type Rect, type Vec2 } from "@infinite-tower/shared";
import { CAMERA_DISTANCE, CAMERA_PIVOT_TILES } from "./facing.js";

const DEG = Math.PI / 180;

export const ROOM = {
  /** As near as it comes on its own: the walker about a quarter of the screen's height, with what's round them. */
  nearTiles: 9,
  /** As high as it rises on its own: past this they'd be seen from straight above. */
  maxPitchRad: 80 * DEG,
  /**
   * What has to be in sight: right against a wall, the walker from the knees up; with this much more room before it,
   * the ground this far in front of their feet too, so it's seen what they stand on. And this far either side.
   */
  kneeTiles: 0.25,
  groundTiles: 0.35,
  groundRoomTiles: 1.2,
  halfWidthTiles: 0.25,
  /** Kept between the eye and a face it stops in front of, so the near plane never cuts into it. */
  marginTiles: 0.3,
  /** As far as an eave reaches over someone who stands against the wall. */
  eaveTiles: 0.35,
  /** Risen this much, it has come in all the way. */
  fullLiftRad: 12 * DEG,
} as const;

/** A block the camera can't see through, from the ground to its top. */
export interface Solid { rect: Rect; topY: number }

export interface CameraRoom {
  /** The least the camera may look down by; `-Infinity` with nothing in the way. */
  pitchRad: number;
  /** The furthest out it may be. */
  distanceTiles: number;
  /** How far it (and what it looks at) moves toward the walker's far side, along the ground. */
  shiftTiles: number;
}

export const CLEAR: CameraRoom = { pitchRad: -Infinity, distanceTiles: CAMERA_DISTANCE.maxTiles, shiftTiles: 0 };

/**
 * How far along the unit way (dx, dz) from (x, z) the rect starts, a little behind them at most (they're under a
 * roof's eave), or Infinity: it's missed, behind, or all round (x, z).
 */
function startsAt({ x: rx, z: rz, w, h }: Rect, x: number, z: number, dx: number, dz: number): number {
  let from = -Infinity, to = Infinity;
  for (const [at, d, lo, hi] of [[x, dx, rx, rx + w], [z, dz, rz, rz + h]] as const) {
    if (Math.abs(d) < 1e-9) {
      if (at <= lo || at >= hi) return Infinity;
      continue;
    }
    from = Math.max(from, Math.min((lo - at) / d, (hi - at) / d));
    to = Math.min(to, Math.max((lo - at) / d, (hi - at) / d));
  }
  return from < to && to > 0 && from > -ROOM.eaveTiles ? from : Infinity;
}

/** The point that has to be in sight past something `start` away: how far out from the walker, and how high. */
export function seenPoint(start: number): { out: number; up: number } {
  const share = clamp((start - WALKER_RADIUS) / ROOM.groundRoomTiles, 0, 1);
  return { out: ROOM.groundTiles * share, up: ROOM.kneeTiles * (1 - share) };
}

/** The slope from `p` up to an eye `dist` out at `pitchRad` round the pivot. */
const slopeFrom = (p: { out: number; up: number }, pitchRad: number, dist: number) =>
  (CAMERA_PIVOT_TILES + dist * Math.sin(pitchRad) - p.up) / (dist * Math.cos(pitchRad) - p.out);

/** The pitch at which that slope is `slope`, from `dist` out. */
const pitchFor = (p: { out: number; up: number }, slope: number, dist: number) =>
  Math.atan(slope) + Math.asin((p.up - CAMERA_PIVOT_TILES - slope * p.out) / (dist * Math.hypot(1, slope)));

const smoothstep = (t: number) => t * t * (3 - 2 * t);

/** The way out from the walker toward the camera is `out`, a unit way on the ground. */
export function cameraRoom(
  solids: readonly Solid[], feet: Vec2, out: Vec2, wish: { pitchRad: number; distanceTiles: number },
): CameraRoom {
  const reach = wish.distanceTiles * Math.cos(wish.pitchRad), near = Math.min(ROOM.nearTiles, wish.distanceTiles);
  // Each solid in the way: the room before it, the point to be seen past it, the slope that takes just over its top,
  // and the pitch that takes wherever from near to where the player has it the camera ends up.
  const steps: { room: number; seen: { out: number; up: number }; slope: number; overRad: number }[] = [];
  for (const { rect, topY } of solids) {
    if (topY <= ROOM.kneeTiles) continue;
    let start = Infinity;
    for (const side of [-ROOM.halfWidthTiles, 0, ROOM.halfWidthTiles]) {
      start = Math.min(start, startsAt(rect, feet.x + out.z * side, feet.z - out.x * side, out.x, out.z));
    }
    if (start >= reach) continue;
    const seen = seenPoint(start), slope = (topY - seen.up) / Math.max(start - seen.out, 0.02);
    if (slope <= slopeFrom(seen, wish.pitchRad, wish.distanceTiles)) continue;
    const room = start - Math.min(ROOM.marginTiles, Math.max(0.05, start / 2));
    const overRad = Math.max(pitchFor(seen, slope, near), pitchFor(seen, slope, wish.distanceTiles));
    steps.push({ room, seen, slope, overRad });
  }
  if (steps.length === 0) return CLEAR;

  // Past each: over its top, or in front of it with the camera no nearer than `near`, whichever is the lower.
  const wanted = Math.max(...steps.map((s) => Math.min(s.overRad, Math.acos(clamp(s.room / near, 0, 1)))));
  const pitchRad = clamp(wanted, wish.pitchRad, Math.max(wish.pitchRad, ROOM.maxPitchRad));
  const cos = Math.cos(pitchRad);
  const lift = smoothstep(clamp((pitchRad - wish.pitchRad) / ROOM.fullLiftRad, 0, 1));
  const pulled = CAMERA_DISTANCE.maxTiles * (near / CAMERA_DISTANCE.maxTiles) ** lift;
  const under = steps.filter((s) => s.overRad > pitchRad + 1e-6);
  const distanceTiles = Math.max(near, Math.min(pulled, ...under.map((s) => s.room / cos)));
  const along = distanceTiles * cos, eyeY = CAMERA_PIVOT_TILES + distanceTiles * Math.sin(pitchRad);
  const shiftTiles = Math.max(0, ...under.map((s) =>
    Math.min(along - s.room, along - s.seen.out - (eyeY - s.seen.up) / s.slope)));
  return { pitchRad, distanceTiles, shiftTiles };
}

/** How much further on than they have got from the camera's focus, which trails them, the walker is looked for. */
const LEAD = 2.5;

/**
 * The room for a walker on their way: where the camera's focus is, where they are, and where they'll soon be, whichever
 * is the tightest, so it has already come in by the time a wall would hide them.
 */
export function roomAhead(
  solids: readonly Solid[], focus: Vec2, walker: Vec2, out: Vec2, wish: { pitchRad: number; distanceTiles: number },
): CameraRoom {
  const dx = walker.x - focus.x, dz = walker.z - focus.z;
  if (Math.hypot(dx, dz) < 1e-3) return cameraRoom(solids, walker, out, wish);
  const rooms = [0, 1, 1 + LEAD / 2, 1 + LEAD]
    .map((k) => cameraRoom(solids, { x: focus.x + dx * k, z: focus.z + dz * k }, out, wish));
  return {
    pitchRad: Math.max(...rooms.map((r) => r.pitchRad)),
    distanceTiles: Math.min(...rooms.map((r) => r.distanceTiles)),
    shiftTiles: Math.max(...rooms.map((r) => r.shiftTiles)),
  };
}
