/**
 * Beards, in the hair's color: an NPC's alone, so not one of the look options players' and NPCs' looks share. Grids over
 * the face and past the chin, with their own lines (the face layer isn't outlined), a gap left for the mouth. From
 * behind none shows, but for a sliver past the cheek a quarter turned.
 * Letters: tones of hair, o outline, d deep, s shadow, b base, l light; "." is left alone.
 */
import { ink, type Art, type ChibiFacing } from "./art.js";
import { BASE, DEEP, LIGHT, OUTLINE, SHADOW, SHINE, rect, union, type Ink, type Mask, type Tone } from "./pixels.js";

const LEGEND: Record<string, Ink> = {
  o: ink("hair", OUTLINE), d: ink("hair", DEEP), s: ink("hair", SHADOW), b: ink("hair", BASE), l: ink("hair", LIGHT),
};
/** The moustache's row, over the mouth. */
const TOP_Y = 15;

/** Each view's grid and its left column. */
type Grids = Partial<Record<ChibiFacing, readonly [x: number, rows: readonly string[]]>>;

/** A tone lighter: a white beard, off long grey hair. */
const PALE: Record<string, Ink> = {
  o: ink("hair", DEEP), d: ink("hair", SHADOW), s: ink("hair", BASE), b: ink("hair", LIGHT), l: ink("hair", SHINE),
};

const beard = (grids: Grids, legend = LEGEND): Art => ({
  chibi: Object.fromEntries(Object.entries(grids).map(([view, [x, rows]]) =>
    [view, { face: (pen) => pen.grid(x, TOP_Y, rows, legend) }])) as Art["chibi"],
});

/** Cropped close: the jaw itself in the hair's color, so it keeps every face shape's outline and never sticks out. */
const SHORT: Partial<Record<ChibiFacing, Mask>> = {
  front: union(rect(8, 17, 23, 20), rect(8, 15, 9, 16), rect(22, 15, 23, 16), rect(13, 15, 18, 15),
    rect(12, 16, 14, 16), rect(17, 16, 19, 16)),
  frontQuarter: union(rect(8, 17, 22, 20), rect(19, 15, 22, 16), rect(10, 15, 15, 15),
    rect(9, 16, 11, 16), rect(14, 16, 16, 16)),
  side: union(rect(7, 17, 18, 20), rect(15, 14, 17, 16), rect(8, 15, 10, 15), rect(10, 16, 14, 16)),
  backQuarter: rect(8, 16, 13, 20),
};
const cropped = (jaw: Tone, chin: Tone): Art => ({
  chibi: Object.fromEntries(Object.entries(SHORT).map(([view, mask]) => [view, {
    head: (pen) => {
      pen.recolor(mask, "skin", ink("hair", jaw));
      pen.shade(rect(0, 18, 31, 20), chin, "hair");
    },
  }])) as Art["chibi"],
});

export const BEARD_TYPES = {
  /** Along the jaw and round the mouth. */
  short: cropped(BASE, SHADOW),
  /** The same, a tone darker: fair hair is too close to skin to show on it. */
  shortFair: cropped(SHADOW, DEEP),
  /** Wide and rounded, from cheek to cheek. */
  full: beard({
    front: [9, [
      "obb.llllll.bbo", "osbblb..blbbso", "osbbbbddbbbbso", "osbblbbbblbbso", ".osbblbblbbso.", "..osbbbbbbso..",
      "...oossssoo...", ".....oooo.....",
    ]],
    frontQuarter: [8, [
      ".bblllllb.bb", "osbb..blbbbs", "osbbddbbbbbs", "osbblbbblbbs", ".osbblbblbso", "..osbbbbbso.", "...oosssoo..",
      ".....ooo....",
    ]],
    side: [7, [
      "..bllbb.bb", "...bbbbbbs", ".olbblbbbs", ".osblbblbs", "..osbbbbso", "..osbbbso.", "...ossoo..", "....oo....",
    ]],
    backQuarter: [8, ["obb", "obbb", "osbb", ".osb", "..os", "...o"]],
  }, PALE),
  /** Narrow, longer, to a point. */
  pointed: beard({
    front: [12, [".bllllb.", "olb..blo", "osbddbso", ".obllbo.", ".osblso.", ".osbbso.", "..osso..", "..osso..", "...oo..."]],
    frontQuarter: [9, [
      ".bllllb.", "olb..blo", "osbddbso", ".obllbo.", ".osblso.", ".osbbso.", "..osso..", "..osso..", "...oo...",
    ]],
    side: [8, ["..llb.", "..lbs.", ".olbs.", ".osblo", ".osbbo", "..osbo", "..oso.", "..oso.", "...o.."]],
    backQuarter: [8, ["ob", "ob", "os", ".ob", ".os", ".oso", "..o"]],
  }),
} as const satisfies Record<string, Art>;
export type Beard = keyof typeof BEARD_TYPES;
