/**
 * The player's defined jaw, and the haircuts to choose between on it. Each cut is a few big clumps laid back to front,
 * every one a shape of its own with a dark seam on its shaded side, so the outline breaks where the clumps do.
 */
import type { Canvas, Mask, Path } from "../canvas.js";
import { HAIRS, SKIN } from "../ramps.js";
import { layered, tied } from "./player-cuts-choppy.js";
import { swept, windblown } from "./player-cuts-swept.js";
import { drawRefinedFace } from "./player-hair.js";
import type { Head } from "./player-heads.js";

const hair = HAIRS.charcoal;

export interface Clump {
  /** Its outline: points ending in `!` are its tips. */
  shape: Path;
  /** Its tone (2 is the hair's own), and its parts one tone darker. */
  tone?: number;
  dark?: readonly Path[];
  /** The light on it, and the brighter middle of that. */
  shine?: readonly Path[];
  glint?: readonly Path[];
  /** Which side its seam is on; `none` for a clump that runs into the one under it. */
  seam?: "left" | "right" | "all" | "none";
  strands?: readonly Path[];
}

export interface Cut {
  /** What hangs behind the neck and shoulders. */
  behind: readonly Clump[];
  over: readonly Clump[];
  /** Bare brow in the light. */
  brow?: Path;
  /** Something tied into the hair, drawn over what's behind. */
  tie?: (c: Canvas) => void;
}

/** Straight down the far cheek, a turn into the chin, a short flat, then a slant up to the turn below the ear. */
const DEFINED: Head["face"] = {
  top: 18,
  rows: `22-43 22-43 22-43 22-43 22-43 22-43 22-43 21-43 21-43 21-43 21-43 21-43 21-43 21-43 21-43 21-43 22-42 22-41 23-41 23-40
    24-39 25-38 26-37 27-36 28-35 30-33`,
};

function clumps(c: Canvas, all: readonly Clump[]): void {
  const covered: Mask = new Uint8Array(c.width * c.height);
  for (const { shape, tone = 2, dark = [], shine = [], glint = [], seam = "right", strands = [] } of all) {
    const body = c.fill(shape, hair[tone]!);
    for (const path of dark) c.fill(path, hair[tone - 1]!, body);
    for (const path of shine) c.fill(path, hair[3], body);
    for (const path of glint) c.fill(path, hair[4], body);
    for (const path of strands) c.line(path, hair[1], body);
    if (seam !== "none") c.edge(body, hair[Math.max(0, tone - 1)]!, seam);
    body.forEach((on, i) => { if (on) covered[i] = 1; });
  }
  c.rim(covered, hair[0]);
}

export function drawBehind(c: Canvas, cut: Cut): void {
  clumps(c, cut.behind);
  cut.tie?.(c);
}

export function drawCut(c: Canvas, cut: Cut): void {
  drawRefinedFace(c, DEFINED, [[27, 41], [28, 42], [29, 42], [30, 43], [31, 43], [32, 43], [33, 43]]);
  if (cut.brow) c.fill(cut.brow, SKIN.light[3]);
  clumps(c, cut.over);
}

export const PLAYER_CUTS = { tied, layered, swept, windblown } as const satisfies Record<string, Cut>;
