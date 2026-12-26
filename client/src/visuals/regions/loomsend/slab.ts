import { patchAt } from "../../overworld/paint/field.js";
import { smoothstep } from "../../overworld/paint/noise.js";
import { mixRgb, RAMPS, type Rgb } from "../palette.js";
import { laidTone, stoneColour } from "../smooth/grounds.js";
import { courseStone } from "../smooth/stones.js";

/**
 * The pad somebody stopped making: a real pad's carving (smooth/grounds.ts), begun at the north and cut round toward the
 * east, then only scratched in, then not even that. No colour was ever laid in its lines, so nothing in it can light.
 */
export const SLAB = { x: 58, z: -41.5, halfX: 6, halfZ: 3.5 };
const RING = { outer: 2.9, inner: 2.35, line: 0.075, notch: 0.13, kerb: 0.3, scratch: 0.028 };
/** Turns round from north, eastward: the ring is cut as far as `cut`, and marked out as far as `marked`. */
export const DONE = { cut: 0.46, marked: 0.72 };
const COURSES = { heights: [1, 1, 1], minLength: 1.4, spanLength: 0.5, radius: 0.03, seed: 9 } as const;

const crisp = (w: number, d: number) => 1 - smoothstep(w - 0.015, w + 0.015, d);

/** How deep (x, z) (world tiles) is cut and how far it's scratched, each 0 to 1. */
export function carvedAt(x: number, z: number): { cut: number; scratch: number } {
  const dx = x - SLAB.x, dz = z - SLAB.z, r = Math.hypot(dx, dz), turn = (Math.atan2(dx, dz) / (Math.PI * 2) + 1) % 1;
  const ring = (w: number) => Math.max(crisp(w, Math.abs(r - RING.outer)), crisp(w * 0.6, Math.abs(r - RING.inner)));
  const across = Math.abs(((turn * 8 + 0.5) % 1) - 0.5) * (Math.PI / 4) * r, between = r > RING.inner && r < RING.outer;
  if (turn <= DONE.cut) return { cut: Math.max(ring(RING.line), between ? crisp(RING.notch / 2, across) : 0), scratch: 0 };
  if (turn > DONE.marked) return { cut: 0, scratch: 0 };
  // A mason's scratched guide: a thin line, lifted and set down again.
  const dashed = (turn * 60) % 1 < 0.7 ? 1 : 0;
  return { cut: 0, scratch: ring(RING.scratch) * dashed };
}

export function slabAt(u: number, v: number): Rgb {
  const x = u, z = -v, hit = courseStone(u, v, COURSES);
  const stone = stoneColour(hit, RAMPS.castleStone, 0.35 + patchAt(u * 0.12, v * 0.12) * 0.35, 0.35, 0.03, 0.07);
  // Its kerb was only dressed along the north and part of the east.
  const north = SLAB.z + SLAB.halfZ - z, east = SLAB.x + SLAB.halfX - x;
  const kerbed = Math.max(crisp(RING.kerb, north), z > SLAB.z ? crisp(RING.kerb, east) : 0);
  const { cut, scratch } = carvedAt(x, z);
  const dressed = mixRgb(stone, laidTone(RAMPS.paleStone, 1), Math.max(kerbed * 0.8, scratch * 0.7));
  return mixRgb(dressed, laidTone(RAMPS.wildStone, -1.3), cut * 0.85);
}
