/** Small things a person always has with them that aren't gear (gear.ts). */
import { palmOf } from "./gear.js";
import type { Limb, Skeleton } from "./pose.js";
import type { Part } from "./render.js";
import { tube, type Ring } from "./shape.js";
import { add, aimed, placed, unit, type V3 } from "./space.js";

/** A rolled proclamation in the fist: cream paper on gilt rods, tied with a ribbon whose ends hang. */
export function scroll(s: Skeleton, arm: Limb): Part[] {
  const palm = palmOf(arm).at, way: V3 = unit([0.2, 0.96, 0.12]), f = aimed(palm, add(palm, way), s.chest.z);
  const ring = (y: number, r: number): Ring => ({ at: placed(f, [0, y, 0]), w: r, d: r });
  const roll = (from: number, to: number, r: number, ink: string, bias = 0): Part =>
    ({ shape: tube([ring(from, r), ring(to, r)], f.x, { smooth: 1, sides: 12 }), ink, bias, weight: 1.4, lift: 1.4, group: "scroll" });
  return [
    roll(-6.4, 7, 2.3, "cream", 0.4), roll(-8.2, -6.4, 1.3, "gilt"), roll(7, 8.8, 1.3, "gilt"), roll(2.4, 4.2, 2.6, "navy"),
    { shape: tube([[0.4, 3.4, 2, 0.9], [1.4, 0.6, 2.6, 0.9], [1.2, -2.6, 2.4, 1]].map(([x, y, z, w]) => ({ at: add(placed(f, [0, 3.4, 0]), [x!, y! - 3.4, z!]), w: w!, d: 0.4 })), f.x, { sides: 8 }), ink: "navy", weight: 1.3, lift: 1.6 },
  ];
}
