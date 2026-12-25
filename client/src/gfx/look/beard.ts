/**
 * Beards, in the hair's color: an NPC's alone, so not one of the look options players' and NPCs' looks share. Grids over
 * the face and past the chin, with their own lines (the face layer isn't outlined), a gap left for the mouth. From
 * behind none shows, but for a sliver past the cheek a quarter turned.
 * Letters: tones of hair, o outline, d deep, s shadow, b base, l light; "." is left alone.
 */
import { ink, type Art, type ChibiFacing } from "./art.js";
import { BASE, DEEP, LIGHT, OUTLINE, SHADOW, type Ink } from "./pixels.js";

const LEGEND: Record<string, Ink> = {
  o: ink("hair", OUTLINE), d: ink("hair", DEEP), s: ink("hair", SHADOW), b: ink("hair", BASE), l: ink("hair", LIGHT),
};
/** The moustache's row, over the mouth. */
const TOP_Y = 15;

/** Each view's grid and its left column. */
type Grids = Partial<Record<ChibiFacing, readonly [x: number, rows: readonly string[]]>>;

const beard = (grids: Grids): Art => ({
  chibi: Object.fromEntries(Object.entries(grids).map(([view, [x, rows]]) =>
    [view, { face: (pen) => pen.grid(x, TOP_Y, rows, LEGEND) }])) as Art["chibi"],
});

export const BEARD_TYPES = {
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
  }),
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
