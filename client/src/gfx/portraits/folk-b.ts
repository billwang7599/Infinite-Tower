/** What the busts of the smith, the king, the priest and seven more townspeople share beyond ramps.ts. */
import type { Ramp } from "../look/palette.js";
import type { Canvas, Mask, Path } from "./canvas.js";

export const CLOTH_B = {
  soot: ["#0b0b12", "#171821", "#23252f", "#32343f", "#494c59", "#707482"],
  hide: ["#1a0e0d", "#38211a", "#573626", "#784e35", "#9c6c49", "#c79a6d"],
  moss: ["#0f1512", "#1f2b20", "#31422f", "#48603d", "#68804f", "#98a977"],
} as const satisfies Record<string, Ramp>;

/** An ear, standing clear of the hair: its shape, and the shade inside. */
export function ear(c: Canvas, skin: Ramp, shape: Path, inside: readonly (readonly [x: number, y: number])[]): Mask {
  const mask = c.fill(shape, skin[3]);
  c.edge(mask, skin[1]);
  for (const [x, y] of inside) c.dot(x, y, skin[2]);
  return mask;
}
