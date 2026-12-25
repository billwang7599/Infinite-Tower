/**
 * How the player's hair is laid on the head, whatever its cut: what hangs behind, a dark cap round the skull, then
 * pointed clumps from the crown, back to front, inside one dark outline.
 */
import type { Ramp } from "../../look/palette.js";
import type { Canvas, Mask, Path } from "../canvas.js";
import { locks, type Lock } from "../hair.js";
import { ACCENTS, CLOTH, SKIN } from "../ramps.js";

export interface HairStyle {
  /** Behind the neck and shoulders, drawn before the clothes. */
  behind: readonly Lock[];
  /** What holds it, drawn over what's behind and under the head's own hair. */
  tie?: (c: Canvas) => void;
  /** Down over the clothes, from under the hair on the head. */
  falls?: readonly Lock[];
  /** The skull's own hair, down to the brow and behind the ear. */
  cap: Path;
  /** The fringe's own shade, so the gaps between its clumps close up before the brow. */
  gaps: Path;
  crown: Path;
  /** What the hair shades of the brow, where it isn't a fringe right across. */
  browShade?: Path;
  clumps: readonly Lock[];
  /** Thin partings, drawn over the cap and under the clumps. */
  strands?: readonly Path[];
  /** The row from which its ends lie on the neck and the clothes, with an outline of their own and a shadow. */
  hem?: number;
}

export function drawHairBehind(c: Canvas, ramp: Ramp, style: HairStyle): void {
  const covered = locks(c, ramp, style.behind);
  if (style.tie || style.hem !== undefined) c.rim(covered, ramp[0]);
  style.tie?.(c);
}

export function drawHair(c: Canvas, ramp: Ramp, style: HairStyle): void {
  const falls = locks(c, ramp, style.falls ?? []);
  c.edge(falls, ramp[0]);
  const cap = c.fill(style.cap, ramp[2]);
  c.fill(style.gaps, ramp[1]);
  c.fill(style.crown, ramp[2]).forEach((on, i) => { if (on) cap[i] = 1; });
  for (const path of style.strands ?? []) c.line(path, ramp[1], cap);
  const hair = locks(c, ramp, style.clumps, cap);
  // The clumps' roots meet out of sight, so no seam shows over the top of the crown.
  c.fill("37,5! 43,5! 43,9! 37,9!", ramp[2], hair);
  c.rim(hair, ramp[0]);
  if (style.hem === undefined) return;
  outlineBelow(c, hair, style.hem, ramp);
  shadeUnder(c, hair.map((on, i) => on | falls[i]!));
}

/** Each lit tone of the skin and the clothes, and the one it turns in the hair's shadow. */
const IN_SHADE = new Map<string | null, string>([
  [SKIN.light[3], SKIN.light[2]],
  ...[CLOTH.slate, CLOTH.linen, ACCENTS.crimson].flatMap((r) => [[r[4], r[2]], [r[3], r[2]], [r[2], r[1]]] as [string, string][]),
]);

/** Below the brow, which has a shade of its own. */
const SHADE_FROM = 28;

function shadeUnder(c: Canvas, hair: Mask): void {
  const lit = c.pixels.slice();
  // From the pixel in the shade to the hair that shades it.
  const over = [-1, 1, -c.width, -c.width - 1, -c.width * 2];
  lit.forEach((colour, i) => {
    const shade = IN_SHADE.get(colour);
    if (shade && !hair[i] && i >= SHADE_FROM * c.width && over.some((to) => hair[i + to])) c.pixels[i] = shade;
  });
}

/** Where it ends on the skin or the clothes; where it ends on more hair it needs no line. */
function outlineBelow(c: Canvas, hair: Mask, row: number, ramp: Ramp): void {
  const under = c.pixels.slice(), tones: readonly (string | null)[] = ramp;
  hair.forEach((on, i) => {
    if (on && i >= row * c.width && [i - 1, i + 1, i + c.width].some((to) => !tones.includes(under[to]!))) c.pixels[i] = ramp[0];
  });
}
