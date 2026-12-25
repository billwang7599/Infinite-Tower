/**
 * How the player's hair is laid on the head, whatever its cut: what hangs behind, a dark cap round the skull, then
 * pointed clumps from the crown, back to front, inside one dark outline.
 */
import type { Ramp } from "../../look/palette.js";
import type { Canvas, Mask, Path } from "../canvas.js";
import { locks, type Lock } from "../hair.js";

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
  /** The row from which its ends lie on the neck and the clothes, and need an outline of their own. */
  hem?: number;
}

export function drawHairBehind(c: Canvas, ramp: Ramp, style: HairStyle): void {
  const covered = locks(c, ramp, style.behind);
  if (style.tie) {
    c.rim(covered, ramp[0]);
    style.tie(c);
  }
}

export function drawHair(c: Canvas, ramp: Ramp, style: HairStyle): void {
  if (style.falls) c.edge(locks(c, ramp, style.falls), ramp[0]);
  const cap = c.fill(style.cap, ramp[2]);
  c.fill(style.gaps, ramp[1]);
  c.fill(style.crown, ramp[2]).forEach((on, i) => { if (on) cap[i] = 1; });
  for (const path of style.strands ?? []) c.line(path, ramp[1], cap);
  const hair = locks(c, ramp, style.clumps, cap);
  // The clumps' roots meet out of sight, so no seam shows over the top of the crown.
  c.fill("37,5! 43,5! 43,9! 37,9!", ramp[2], hair);
  c.rim(hair, ramp[0]);
  if (style.hem !== undefined) outlineBelow(c, hair, style.hem, ramp[0]);
}

function outlineBelow(c: Canvas, hair: Mask, row: number, colour: string): void {
  hair.forEach((on, i) => {
    if (on && i >= row * c.width && [i - 1, i + 1, i + c.width].some((next) => !hair[next])) c.pixels[i] = colour;
  });
}
