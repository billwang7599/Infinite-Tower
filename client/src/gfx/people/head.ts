/** The head under the hair: a soft anime skull and jaw, and ears. Its face is drawn over it by hand (face.ts). */
import { at } from "./body.js";
import type { Part } from "./render.js";
import { ringsIn, tube } from "./shape.js";
import { placed, times, type Frame } from "./space.js";

/** The head's size against the first drawing of it: everything on it is measured before this. */
export const HEAD = 1.2;
/** The head's own space. */
export const headFrame = (f: Frame): Frame =>
  ({ at: f.at, x: times(f.x, HEAD), y: times(f.y, HEAD), z: times(f.z, HEAD) });

/** From the chin (0) to the top of the skull; `jaw` widens or narrows it. */
export function skull(neck: Frame, jaw = 1): Part[] {
  const f = headFrame(neck);
  const rings = [
    at(0, 0, 5, 0.6, 1, 1), at(0, 0.7, 4, 2.4 * jaw, 3.2, 3), at(0, 2.4, 2.4, 5.2 * jaw, 5.3, 5), at(0, 5, 1, 8 * jaw, 7, 7),
    at(0, 8, 0.4, 9.3, 8, 8.4), at(0, 12, 0, 9.8, 8.8, 9.6), at(0, 16.5, 0, 8.8, 8.4, 8.8), at(0, 20, -0.2, 6, 6, 6.2),
    at(0, 22, -0.4, 0, 0, 0),
  ];
  const ear = (s: 1 | -1): Part => ({
    shape: tube([[4.6, -0.2, 0.3], [6, 0, 1.1], [8, -0.3, 1.5], [9.6, -0.7, 1.3], [10.4, -0.9, 0]].map(([y, z, d]) =>
      ({ at: placed(f, [s * 9.5, y!, z! - 0.4]), w: Math.min(0.9, d!), d: d! })), f.x, { sides: 10 }),
    ink: "skin", group: "face", bias: -0.3, paint: (_, v) => (v > 0.25 && v < 0.75 ? -0.5 : 0),
  });
  return [
    // Its form is kept flat: a face shaded like a ball is a pillow. Only the jaw's underside and far cheek turn away.
    { shape: tube(ringsIn(f, rings), f.x, { sides: 24, smooth: 4 }), ink: "skin", group: "face", form: 0.35 },
    ear(1), ear(-1),
    // The nose is only a small rise: it shows in the outline from the side.
    { shape: tube(ringsIn(f, [at(0, 7.4, 6.6, 0.4, 0.4), at(0, 6, 7, 0.8, 0.9), at(0, 5.2, 6.8, 0.6, 0.5), at(0, 4.7, 6.4, 0, 0)]), f.x, { sides: 8 }),
      ink: "skin", group: "face", form: 0.2 },
  ];
}
