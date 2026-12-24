import type { TileKind } from "@infinite-tower/shared";
import { noiseAt, patchAt } from "../../overworld/paint/field.js";
import { dist2, hash2, smoothstep } from "../../overworld/paint/noise.js";
import { mixRgb, RAMPS, tone } from "../palette.js";
import { laidTone, stoneColour, type GroundSpot, type SmoothGround } from "./grounds.js";

/** The castle's marble: warm cream and grey squares, each veined and worn soft at its corners. */
const MARBLE_DARK = RAMPS.darkMarble;

/**
 * The castle hall's floor: a checker of veined marble, and where it meets a wall a border of the dark stone with a
 * thin gold inlay, so the hall's floor is framed, not cut off.
 */
export const marble: SmoothGround = (u, v, at) => {
  const border = hallBorder(u, v, at);
  if (border < MARBLE.border) {
    const inlay = 1 - smoothstep(0.008, 0.02, Math.abs(border - MARBLE.border * 0.62));
    const hit = { id: hash2(Math.floor(u / 1.5), Math.floor(v / 1.5), 34), inside: Math.min(border + 0.06, MARBLE.border - border), edgeY: 1 };
    return mixRgb(stoneColour(hit, MARBLE_DARK, -0.15, 0.2, 0.016, 0.05), tone(RAMPS.gold, 0.1), inlay * 0.8);
  }
  const sx = Math.floor(u), sy = Math.floor(v), dark = (sx + sy) % 2 !== 0;
  const fx = u - sx - 0.5, fy = v - sy - 0.5, inside = 0.5 - Math.max(Math.abs(fx), Math.abs(fy));
  const hit = { id: hash2(sx, sy, 31), inside, edgeY: fy < 0 ? -1 : 1 };
  // A vein or two wandering across each square, and its corners worn a little darker where feet have scuffed them.
  const vein = 1 - smoothstep(0.0, 0.03, Math.abs(noiseAt(u * 1.3 + sx * 0.7, v * 1.3 + sy * 1.3) - 0.5 + 0.12 * Math.sin((u + v) * 3)));
  const scuff = smoothstep(0.32, 0.5, dist2(fx, fy)) * 0.18;
  const ramp = dark ? MARBLE_DARK : RAMPS.paleStone, base = dark ? 0.35 : 0.55;
  const c = stoneColour(hit, ramp, base - scuff + (patchAt(u * 0.2, v * 0.2) - 0.5) * 0.15, 0.2, 0.018, 0.05);
  return vein > 0 ? mixRgb(c, laidTone(ramp, dark ? -0.4 : 0.05), vein * 0.22) : c;
};

const MARBLE = { border: 0.45 } as const;
const HALL: ReadonlySet<TileKind | null> = new Set<TileKind | null>(["marble", "carpet", "pad"]);

const isWall = (at: GroundSpot, dx: number, dz: number): boolean => !HALL.has(at.kindAt(at.tx + dx, at.tz + dz));

/** How far (tiles) a point of the hall's floor is from a wall beside its tile (beyond MARBLE.border: far enough). */
function hallBorder(u: number, v: number, at: GroundSpot): number {
  const fx = u - at.tx, fz = -v - at.tz;
  // Painting is hot: a neighbour is looked up only for a point near enough to its side to lie in the border.
  let d = Infinity;
  if (fx < MARBLE.border && isWall(at, -1, 0)) d = fx;
  if (1 - fx < Math.min(d, MARBLE.border) && isWall(at, 1, 0)) d = 1 - fx;
  if (fz < Math.min(d, MARBLE.border) && isWall(at, 0, -1)) d = fz;
  if (1 - fz < Math.min(d, MARBLE.border) && isWall(at, 0, 1)) d = 1 - fz;
  return d;
}
