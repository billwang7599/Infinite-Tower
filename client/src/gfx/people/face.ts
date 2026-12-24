/** Lays a person's hand-drawn face (eyes.ts) on their head, for the way round it's seen. */
import { EYE_DRAWINGS, MOUTHS, type EyeKind, type FaceView, type Grid, type MouthKind } from "./eyes.js";
import { BASE, DEEP, LIGHT, onPicture, OUTLINE, SHADOW, SHINE, type Stamp, type View } from "./render.js";
import type { Frame } from "./space.js";

export interface FaceKind { eyes: EyeKind; mouth: MouthKind }

const INKS = {
  L: ["line", OUTLINE], l: ["line", SHADOW], w: ["white", BASE], W: ["white", SHADOW], p: ["iris", OUTLINE],
  I: ["iris", DEEP], i: ["iris", BASE], j: ["iris", LIGHT], g: ["white", SHINE], r: ["skin", SHADOW],
  c: ["blush", LIGHT], n: ["skin", SHADOW], m: ["mouth", DEEP], M: ["mouth", BASE], b: ["hair", DEEP], B: ["hair", BASE],
} as const satisfies Stamp["inks"];

const mirrored = (rows: Grid): string[] => rows.map((r) => [...r].reverse().join(""));

/** The face as seen this far round: which drawing, and whether it's flipped; none from behind. */
export function faceView(yawRad: number): { view: FaceView; flip: boolean } | null {
  const turn = Math.atan2(Math.sin(yawRad), Math.cos(yawRad)), off = Math.abs(turn) * (180 / Math.PI);
  if (off > 112) return null;
  return { view: off < 22 ? "front" : off < 67 ? "quarter" : "side", flip: turn < 0 };
}

/** How far over the chin's row each thing's top row sits. */
const UP = { eyes: 14, nose: 6, cheek: 7, mouth: 4 };
/** How far toward the way it faces each thing's middle sits. */
const SHIFT: Record<FaceView, { eyes: number; nose: number; cheek: number; mouth: number }> = {
  front: { eyes: 0, nose: 0, cheek: 0, mouth: 0 },
  quarter: { eyes: 4, nose: 7, cheek: 4, mouth: 6 },
  side: { eyes: 7, nose: 9, cheek: 5, mouth: 8 },
};
const CHEEKS: Record<FaceView, Grid> = { front: ["ccc.........ccc"], quarter: ["ccc......cc"], side: ["ccc"] };

export function face(f: Frame, kind: FaceKind, shut: boolean, view: View): Stamp[] {
  const seen = faceView(view.yawRad);
  if (!seen) return [];
  const [cx, cy] = onPicture(f.at, view), way = seen.flip ? -1 : 1, shift = SHIFT[seen.view];
  // The face is in front of the neck, and we look down on it a little: so it's drawn a little under the chin's height.
  const chinX = Math.floor(cx) - (seen.flip ? 1 : 0), chinY = Math.round(cy + 0.2);
  const lay = (rows: Grid, off: number, up: number, over: readonly string[] = ["skin"]): Stamp => ({
    at: [chinX + way * off + (seen.flip && rows[0]!.length % 2 === 0 ? 1 : 0), chinY - up],
    rows: seen.flip ? mirrored(rows) : rows, inks: INKS, over,
  });
  const { brow, open, shut: closed } = EYE_DRAWINGS[kind.eyes][seen.view];
  return [
    lay(CHEEKS[seen.view], shift.cheek, UP.cheek), lay(["n"], shift.nose, UP.nose), lay(MOUTHS[kind.mouth][seen.view], shift.mouth, UP.mouth, ["skin", "hair"]),
    // Drawn over the fringe, as in anime: a face is read by its brows.
    lay(brow, shift.eyes, UP.eyes + brow.length, ["skin", "hair"]), lay(shut ? closed : open, shift.eyes, UP.eyes),
  ];
}
