import { mixRgb, RAMPS, tone } from "../../regions/palette.js";
import type { CellPaint } from "./atlas.js";
import { boards, bond, plaster, wash } from "./cellKit.js";
import { SOLID_CELL } from "../solids/atlas.js";

/**
 * The solid props' atlas (statues, fences, carts, cranes, shacks, ruins) in the smooth look. A statue's bronze has
 * gone to patina, so it takes the teal slate ramp: soft folds down the cloth, lighter where it catches the light.
 */
const bronze: CellPaint = (s, t) =>
  tone(RAMPS.slateTeal, -0.05 + Math.cos(s * Math.PI * 2 * 4) * 0.16 + wash(s, t, 2, 51) * 0.4);

const bronzeDark: CellPaint = (s, t) => tone(RAMPS.slateTeal, -0.65 + wash(s, t, 2, 52) * 0.35);
const bronzeLight: CellPaint = (s, t) => tone(RAMPS.slateTeal, 0.55 + wash(s, t, 2, 53) * 0.35);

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
