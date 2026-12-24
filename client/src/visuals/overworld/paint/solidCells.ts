import { mixRgb, RAMPS, tone } from "../../regions/palette.js";
import type { CellPaint } from "./atlas.js";
import { boards, bond, plaster, wash } from "./cellKit.js";
import { smoothstep } from "./noise.js";
import { SOLID_CELL } from "../solids/atlas.js";

/**
 * The solid props' atlas (statues, fences, carts, cranes, shacks, ruins) in the smooth look. A statue is old bronze
 * gone to verdigris: its folds are cut into the shape (solids/statue.ts), and its cell runs across (s) from a raised
 * surface, pale green where the weather reaches, to a crease, dark bronze with patina gathered in it, so the shape's
 * light and this shade agree. Up the cell (t) it's a little darker at the foot, where rain runs and dirt settles.
 */
const verdigris = (s: number, t: number) =>
  mixRgb(tone(RAMPS.slateTeal, 0.35 + wash(s, t, 2, 51) * 0.35), tone(RAMPS.slateTeal, -0.15), Math.max(0, 0.45 - t) * 0.8);

const bronze: CellPaint = (s, t) => {
  const deep = mixRgb(tone(RAMPS.bronze, -0.85), tone(RAMPS.slateTeal, -0.9), 0.45);
  return mixRgb(verdigris(s, t), deep, smoothstep(0.1, 0.95, s) * 0.85);
};

/** The base: dark cast bronze, patina only in streaks. */
const bronzeDark: CellPaint = (s, t) => mixRgb(tone(RAMPS.bronze, -0.75 + wash(s, t, 2, 52) * 0.3), tone(RAMPS.slateTeal, -0.6), 0.45);
/** Bronze worn bright by hands and weather: the sword, the circlet, the belt, the one warm thing on it. */
const bronzeLight: CellPaint = (s, t) => mixRgb(tone(RAMPS.bronze, 0.35 + wash(s, t, 2, 53) * 0.3), tone(RAMPS.slateTeal, 0.2), 0.2);

const rope: CellPaint = (s, t) => mixRgb(tone(RAMPS.autumn, 0.5), tone(RAMPS.wood, 0.4), 0.5 + Math.sin((s + t) * 40) * 0.2);

export function solidCells(): Map<number, CellPaint> {
  const C = SOLID_CELL;
  return new Map<number, CellPaint>([
    [C.bronze, bronze], [C.bronzeDark, bronzeDark], [C.bronzeLight, bronzeLight],
    [C.wood, boards(RAMPS.wood, 3, 0, 61)],
    [C.woodDark, boards(RAMPS.wood, 3, -0.55, 62)],
    [C.planks, boards(RAMPS.wood, 6, -0.2, 63, true)],
    [C.cutBlocks, bond({ ramp: RAMPS.paleStone, courses: 4, blocks: 2, joint: 0.012, bevel: 0.035, round: 0.03, base: 0, spread: 0.3, seed: 64 })],
    [C.cutPlain, plaster(RAMPS.paleStone, 0.1, 65)],
    [C.ruin, bond({ ramp: RAMPS.wildStone, courses: 6, blocks: 3, joint: 0.014, bevel: 0.03, round: 0.04, base: 0, spread: 0.45, seed: 66 })],
    [C.ruinTop, plaster(RAMPS.wildStone, 0.2, 67)],
    [C.iron, (s, t) => tone(RAMPS.iron, 0.1 + wash(s, t, 3, 68) * 0.4)],
    [C.ironDark, (s, t) => tone(RAMPS.iron, -0.5 + wash(s, t, 3, 69) * 0.3)],
    [C.rope, rope],
    [C.footing, bond({ ramp: RAMPS.castleStone, courses: 2, blocks: 2, joint: 0.014, bevel: 0.04, round: 0.04, base: -0.1, spread: 0.3, seed: 70 })],
  ]);
}
