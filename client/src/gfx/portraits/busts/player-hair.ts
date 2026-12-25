/**
 * How the player's hair is laid on the head, whatever its cut: what hangs behind, a dark cap round the skull, then
 * pointed clumps from the crown, back to front, inside one dark outline.
 */
import type { Ramp } from "../../look/palette.js";
import { trace, type Canvas, type Mask, type Path } from "../canvas.js";
import { locks, type Lock } from "../hair.js";
import { ACCENTS, CLOTH, SKIN } from "../ramps.js";

/** A haircut, as drawn for a roomy head; `fitted` brings it in to a crown. */
export interface HairStyle {
  /** Behind the neck and shoulders, drawn before the clothes. */
  behind: readonly Lock[];
  /** Tied up behind the head, under its own hair: the tail, and the top left corner of the tie. */
  tail?: { locks: readonly Lock[]; tie: readonly [x: number, y: number] };
  /** Down over the clothes, from under the hair on the head. */
  falls?: readonly Lock[];
  /** The skull's own hair, down to the brow and behind the ear. */
  cap: Path;
  /** The fringe's own shade, so the gaps between its clumps close up before the brow. */
  gaps: Path;
  /** What the hair shades of the brow, where it isn't a fringe right across. */
  browShade?: Path;
  clumps: readonly Lock[];
  /** Thin partings, drawn over the cap and under the clumps. */
  strands?: readonly Path[];
  /** The row from which its ends lie on the neck and the clothes, with an outline of their own and a shadow. */
  hem?: number;
}

const { crimson } = ACCENTS;
const TIE = [".rr.", "rRSr", "rRRr", "rRRr", "rrRr", ".rr."];

export function drawHairBehind(c: Canvas, ramp: Ramp, style: Fitted): void {
  const { behind, tail, hem } = style;
  const covered = locks(c, ramp, [...behind, ...(tail?.locks ?? [])]);
  if (tail || hem !== undefined) c.rim(covered, ramp[0]);
  if (tail) c.stamp(Math.round(tail.tie[0]), Math.round(tail.tie[1]), TIE, { r: crimson[1], R: crimson[3], S: crimson[4] });
}

export function drawHair(c: Canvas, ramp: Ramp, style: Fitted): void {
  const falls = locks(c, ramp, style.falls ?? []);
  c.edge(falls, ramp[0]);
  const bare = c.pixels.slice(), dome = c.cover(trace(style.dome, true)), cap = c.fill(style.cap, ramp[2]);
  c.fill(style.gaps, ramp[1]);
  c.paint(dome, ramp[2]).forEach((on, i) => { if (on) cap[i] = 1; });
  for (const path of style.strands ?? []) c.line(path, ramp[1], cap);
  const hair = locks(c, ramp, style.clumps, cap);
  for (let i = 0; i < DOME_TO * c.width; i++) if (hair[i] && !dome[i]) { hair[i] = 0; c.pixels[i] = bare[i]!; }
  for (const path of style.lights) c.line(path, ramp[3], dome);
  for (const path of style.partings) c.line(path, ramp[1], dome);
  c.rim(hair, ramp[0]);
  if (style.hem === undefined) return;
  outlineBelow(c, hair, style.hem, ramp);
  shadeUnder(c, hair.map((on, i) => on | falls[i]!));
}

/** A cut brought in to a crown, with the skull's outline and the strands over it. */
export interface Fitted extends HairStyle {
  dome: Path;
  partings: readonly Path[];
  lights: readonly Path[];
}

/** The row the skull's outline is widest at: above it no clump stands outside it. */
const DOME_TO = 17;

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
