import { smoothstep } from "../../overworld/paint/noise.js";

/** One boot's way down the avenue to the stair's foot: world tiles, walked south. None come back. */
export const BOOT_TRAIL = { x: 58.3, fromZ: -46.6, toZ: -52.8, strideTiles: 0.5, apartTiles: 0.13 };
const SOLE = { half: 0.075, long: 0.13 }, HEEL = { back: 0.2, half: 0.06, long: 0.05 };

const oval = (dx: number, dz: number, half: number, long: number) => 1 - smoothstep(0.75, 1.05, Math.hypot(dx / half, dz / long));

/** How far (x, z), in world tiles, is inside a print: 0 to 1. */
export function printAt(x: number, z: number): number {
  const { x: line, fromZ, toZ, strideTiles, apartTiles } = BOOT_TRAIL;
  if (Math.abs(x - line) > 0.4 || z > fromZ + 0.4 || z < toZ - 0.4) return 0;
  const last = Math.floor((fromZ - toZ) / strideTiles), near = Math.round((fromZ - z) / strideTiles);
  let most = 0;
  for (let k = Math.max(0, near - 1); k <= Math.min(last, near + 1); k++) {
    const dx = x - line - (k % 2 ? apartTiles : -apartTiles), dz = z - (fromZ - k * strideTiles);
    most = Math.max(most, oval(dx, dz, SOLE.half, SOLE.long), oval(dx, dz - HEEL.back, HEEL.half, HEEL.long));
  }
  return most;
}
