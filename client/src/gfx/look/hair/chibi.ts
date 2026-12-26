/**
 * How the chibi's hair is drawn: each cut (short.ts, bob.ts, long.ts, ponytail.ts) is a hand-drawn grid for each way it
 * faces, from the same crown (crowns.ts), close to the skull (head.ts). Light from the top left. The outline pass
 * (pixels.ts) draws the edges, so a grid holds only the tones inside them.
 * Letters: tones of hair, h shine, l light, b base, s shadow, d deep; of the tie, T base, t shadow; k a leather thong; "." is left alone.
 */
import { ink, type Art, type ChibiFacing, type Piece } from "../art.js";
import { CHIBI_EARS } from "../head.js";
import { BASE, DEEP, LIGHT, SHADOW, SHINE, gridMask, shift, type Ink } from "../pixels.js";

const LEGEND: Record<string, Ink> = {
  h: ink("hair", SHINE), l: ink("hair", LIGHT), b: ink("hair", BASE), s: ink("hair", SHADOW), d: ink("hair", DEEP),
  T: ink("accent", BASE), t: ink("accent", SHADOW),
  k: ink("leather", BASE),
};
/** Every grid's top left. */
const X = 6, Y = 3;

export interface HairView {
  /** Over the head. */
  over: readonly string[];
  /** Behind the head and body. */
  behind?: readonly string[];
  /** The ears show past the head, front or back. */
  ears?: true;
  /** A tie and its tail, over the rest of the hair. */
  tail?: readonly string[];
}
export type ChibiCut = Readonly<Record<ChibiFacing, HairView>>;

const hairPiece = ({ over, behind, ears, tail }: HairView): Piece => {
  const shadow = shift(gridMask(X, Y, over), 0, 1);
  return {
    hairBack: (pen) => {
      if (ears) pen.fill(CHIBI_EARS, ink("skin", BASE));
      if (behind) pen.grid(X, Y, behind, LEGEND);
    },
    hair: (pen) => {
      pen.castShadow(shadow, "skin");
      pen.grid(X, Y, over, LEGEND);
      if (tail) pen.grid(X, Y, tail, LEGEND);
    },
  };
};

/** The cut on the chibi, every way it faces. */
export const hairArt = (cut: ChibiCut) => ({
  chibi: {
    front: hairPiece(cut.front),
    frontQuarter: hairPiece(cut.frontQuarter),
    side: hairPiece(cut.side),
    backQuarter: hairPiece(cut.backQuarter),
    back: hairPiece(cut.back),
  },
}) satisfies Art;
