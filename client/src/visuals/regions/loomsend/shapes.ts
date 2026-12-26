import { cone, type Geo } from "../../overworld/solids/geo.js";

/** A ball of `bands` belts resting on (x, y, z); `belt`: the picture each wears, from the foot up. */
export function ball(g: Geo, x: number, y: number, z: number, r: number, belt: (i: number) => number, bands = 7): void {
  const at = (i: number) => (i / bands) * Math.PI - Math.PI / 2;
  for (let i = 0; i < bands; i++) {
    const a = at(i), b = at(i + 1);
    cone(g, x, z, 10, Math.cos(a) * r, y + r + Math.sin(a) * r, Math.max(0, Math.cos(b) * r), y + r + Math.sin(b) * r, belt(i));
  }
}

/** A block standing on `y0`, round (x, z). */
export function block(g: Geo, x: number, z: number, w: number, d: number, y0: number, y1: number, side: number, top = side, bottom: number | null = null): void {
  g.box([x - w / 2, y0, z - d / 2], [x + w / 2, y1, z + d / 2], side, top, false, bottom);
}

