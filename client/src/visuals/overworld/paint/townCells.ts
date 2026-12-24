import { blendRamp, mixRgb, RAMPS, rgbOf, tone, type Rgb } from "../../regions/palette.js";
import type { CellPaint } from "./atlas.js";
import { band, boards, bond, inside, layer, plaster, roofTiles, wash } from "./cellKit.js";
import { smoothstep } from "./noise.js";

/**
 * Highmere's buildings in the smooth look: every cell of the town's atlas (buildings.ts's CELL), painted soft from the
 * palette. Walls are quiet washes or soft-jointed blocks, roofs rounded tiles in rows, trims and frames wood with a
 * gentle grain; windows and doors are stretched over their opening, so they're drawn whole.
 */
export interface TownCellIds {
  timber: number; stone: number; ochre: number; brick: number; ashlar: number; walk: number; plinth: number; trim: number;
  red: number; slate: number; brown: number; green: number; ridge: number; chimney: number; door: number; doorArched: number;
  window: number; shutter: number; planter: number; bloom: number; lantern: number; banner: number; shaft: number;
  marble: number; iron: number; slit: number; sign: number; jet: number;
  castleWalk: number; castlePlinth: number;
}

const SIGNS = 4;

/**
 * Dressed stone for caps, kerbs and bases in the town (a plinth's cap, the fountain's rim): the castle's grey warmed
 * toward the paving's buff, so under a blue sky its shade reads cool grey, never lilac.
 */
const DRESSED = blendRamp(RAMPS.castleStone, RAMPS.paleStone, 0.5);
/** The castle's ashlar has a block here and there of a warmer, honey stone, so a long wall is never one flat tone. */
const WARM_ASHLAR = blendRamp(RAMPS.castleWall, RAMPS.autumn, 0.15);

/** Half-timbering: plaster panels framed by soft wood beams (a post, a rail and two braces a cell). */
const timber: CellPaint = (s, t) => {
  const wall = plaster(RAMPS.plaster, 0.05, 3)(s, t);
  const post = Math.min(s, 1 - s), rail = Math.abs(t - 0.5);
  // A chevron of braces in the upper panel.
  const brace = t > 0.5 ? Math.min(Math.abs(s - t + 0.5), Math.abs(1 - s - t + 0.5)) / Math.SQRT2 : 1;
  const d = Math.min(post, rail, brace);
  const beam = 1 - smoothstep(0.035, 0.055, d);
  const wood = tone(RAMPS.wood, -0.7 + wash(s, t, 4, 9) * 0.3 + 0.35 * (1 - smoothstep(0, 0.03, d)));
  return layer(wall, wood, beam);
};

const ochre: CellPaint = (s, t) => mixRgb(plaster(RAMPS.plaster, -0.2, 5)(s, t), tone(RAMPS.autumn, 0.3), 0.35);

const window: CellPaint = (s, t) => {
  const frame = tone(RAMPS.wood, -0.4);
  const pane = inside(((s * 2) % 1) - 0.5, ((t * 2) % 1) - 0.5, 0.4, 0.4, 0.06);
  // Glass: the sky's colour, lighter at the top of each pane with a soft glint.
  const pt = (t * 2) % 1, glass = mixRgb(tone(RAMPS.slateBlue, -0.6), tone(RAMPS.water, 0.6), pt * 0.8);
  const glint = (1 - smoothstep(0.0, 0.08, Math.abs(((s * 2) % 1) - pt * 0.6 - 0.1))) * 0.35 * pt;
  return layer(frame, mixRgb(glass, rgbOf(RAMPS.plaster.light), glint), smoothstep(0, 0.03, pane));
};

/** Where a window's panes glow at night (the glow atlas). */
const windowGlow: CellPaint = (s, t) => {
  const pane = inside(((s * 2) % 1) - 0.5, ((t * 2) % 1) - 0.5, 0.4, 0.4, 0.06);
  return pane > 0 ? mixRgb([0, 0, 0], tone(RAMPS.autumn, 0.3), 0.28 + 0.12 * ((t * 2) % 1)) : [0, 0, 0];
};

function door(arched: boolean): CellPaint {
  const planks = boards(RAMPS.wood, 4, -0.15, 13, true);
  return (s, t) => {
    let c = planks(s, t);
    c = layer(c, tone(RAMPS.iron, 0), band(t, 0.28, 0.33, 0.01) + band(t, 0.7, 0.75, 0.01));
    const knob = 1 - smoothstep(0.03, 0.045, Math.hypot(s - 0.78, t - 0.5));
    c = layer(c, tone(RAMPS.gold, 0.2), knob);
    if (arched) {
      // Outside the arch the stone of the doorway shows.
      const r = Math.hypot((s - 0.5) * 1.0, Math.max(0, t - 0.72) * 1.8);
      c = layer(c, tone(RAMPS.castleStone, -0.2), smoothstep(0.47, 0.5, r));
    }
    return c;
  };
}

const shutter: CellPaint = (s, t) => {
  const slats = boards(RAMPS.slateTeal, 6, 0.1, 17)(s, t);
  return layer(slats, tone(RAMPS.slateTeal, -0.8), 1 - smoothstep(0.03, 0.06, Math.min(s, 1 - s)));
};

const bloom: CellPaint = (s, t) => {
  const leaf = tone(RAMPS.leaves, wash(s, t, 3, 21) * 1.2);
  const cells = 5, gx = Math.floor(s * cells), gy = Math.floor(t * cells);
  const fx = s * cells - gx - 0.5, fy = t * cells - gy - 0.5, petal = [RAMPS.clothRed, RAMPS.gold, RAMPS.plaster][(gx + gy * 2) % 3]!;
  return layer(leaf, tone(petal, 0.6), 1 - smoothstep(0.22, 0.3, Math.hypot(fx, fy)));
};

const lantern: CellPaint = (s, t) => {
  const glass = inside(s - 0.5, t - 0.5, 0.36, 0.38, 0.08);
  const light = mixRgb(tone(RAMPS.gold, 1), rgbOf("#fff3cf"), 1 - smoothstep(0, 0.3, Math.hypot(s - 0.5, t - 0.45)));
  return layer(tone(RAMPS.iron, 0.1), light, smoothstep(0, 0.03, glass));
};

const lanternGlow: CellPaint = (s, t) => {
  const glass = inside(s - 0.5, t - 0.5, 0.36, 0.38, 0.08);
  return glass > 0 ? mixRgb([0, 0, 0], tone(RAMPS.gold, 0.8), 0.9) : [0, 0, 0];
};

const banner: CellPaint = (s, t) => {
  let c = tone(RAMPS.clothRed, -0.1 + wash(s, t, 2, 25) * 0.4 + (Math.sin(s * Math.PI * 4) * 0.08));
  c = layer(c, tone(RAMPS.gold, 0.1), 1 - smoothstep(0.08, 0.1, Math.min(s, 1 - s)));
  // The Empire's mark: a gold sun.
  const r = Math.hypot(s - 0.5, (t - 0.55) * 1.1);
  c = layer(c, tone(RAMPS.gold, 0.4), (1 - smoothstep(0.13, 0.15, r)) + band(r, 0.2, 0.22, 0.01));
  return c;
};

/** The hall's pillars: the castle wall's stone, a little paler, so their shade is a warm grey, never pink. */
const PILLAR = blendRamp(RAMPS.castleWall, RAMPS.paleStone, 0.25);

const shaft: CellPaint = (s, t) => {
  const flute = Math.cos(s * Math.PI * 2 * 8);
  return tone(PILLAR, 0.35 + flute * 0.18 + wash(s, t, 2, 29) * 0.2);
};

const marble: CellPaint = (s, t) => {
  const vein = 1 - smoothstep(0.0, 0.025, Math.abs(wash(s, t, 3, 31) + 0.15 * Math.sin((s + t) * 6.283)));
  return mixRgb(tone(PILLAR, 0.5 + wash(s, t, 2, 33) * 0.25), tone(PILLAR, -0.1), vein * 0.4);
};

const iron: CellPaint = (s, t) => tone(RAMPS.iron, 0.05 + wash(s, t, 3, 35) * 0.4 + (t > 0.85 ? 0.3 : 0));

const slit: CellPaint = (s, t) =>
  layer(bond({ ramp: RAMPS.castleStone, courses: 4, blocks: 2, joint: 0.012, bevel: 0.03, round: 0.03, base: 0, spread: 0.3, seed: 37 })(s, t),
    tone(RAMPS.iron, -1), smoothstep(-0.01, 0.01, inside(s - 0.5, t - 0.5, 0.18, 0.45, 0.1)));

/**
 * A jet: falling water, the basin's deep blue lifted towards white light, paler down its middle (s 0.3..0.7 across
 * it, t along). The ramp's pale tones read mint against the basin's blue body, so the jet starts from its deep one.
 */
const jet: CellPaint = (s, t) =>
  mixRgb(tone(RAMPS.water, -1), rgbOf(RAMPS.castleStone.light), 0.45 + wash(s, t, 3, 57) * 0.1 + (1 - Math.abs(s - 0.5) * 4) * 0.3);

const planter = boards(RAMPS.wood, 3, -0.2, 41, true);

function sign(kind: number): CellPaint {
  const board = boards(RAMPS.wood, 3, 0.15, 43 + kind);
  const marks: ((s: number, t: number) => number)[] = [
    (s, t) => 1 - smoothstep(0.17, 0.2, Math.hypot(s - 0.5, (t - 0.5) * 0.8)),                  // a loaf
    (s, t) => 1 - smoothstep(0.17, 0.2, Math.hypot(s - 0.5, t - 0.5)),                            // a coin
    (s, t) => smoothstep(-0.01, 0.01, inside(s - 0.5, t - 0.42, 0.28, 0.1, 0.04))
      + smoothstep(-0.01, 0.01, inside(s - 0.5, t - 0.6, 0.12, 0.1, 0.03)),                       // an anvil
    (s, t) => smoothstep(-0.01, 0.01, inside(s - 0.5, t - 0.65, 0.06, 0.14, 0.03))
      + 1 - smoothstep(0.15, 0.18, Math.hypot(s - 0.5, t - 0.38)),                                  // a flask
  ];
  const colour = [RAMPS.autumn, RAMPS.gold, RAMPS.castleStone, RAMPS.water][kind]!;
  return (s, t) => {
    const frame = 1 - smoothstep(0.06, 0.09, Math.min(s, 1 - s, t, 1 - t));
    const c = layer(board(s, t), tone(RAMPS.wood, -0.8), frame);
    return layer(c, tone(colour, 0.4), marks[kind]!(s, t));
  };
}

export function townCells(c: TownCellIds): Map<number, CellPaint> {
  const cells = new Map<number, CellPaint>([
    [c.timber, timber],
    [c.stone, bond({ ramp: RAMPS.castleStone, courses: 4, blocks: 3, joint: 0.012, bevel: 0.05, round: 0.035, base: 0.1, spread: 0.42, seed: 1, alt: { ramp: DRESSED, share: 0.3 } })],
    [c.ochre, ochre],
    [c.brick, bond({ ramp: RAMPS.brick, courses: 10, blocks: 5, joint: 0.009, bevel: 0.02, round: 0.02, base: 0, spread: 0.3, seed: 2 })],
    [c.ashlar, bond({ ramp: RAMPS.castleWall, courses: 4, blocks: 2, joint: 0.012, bevel: 0.05, round: 0.03, base: 0.1, spread: 0.36, seed: 4, alt: { ramp: WARM_ASHLAR, share: 0.18 } })],
    [c.walk, bond({ ramp: DRESSED, courses: 2, blocks: 2, joint: 0.014, bevel: 0.05, round: 0.03, base: 0.1, spread: 0.3, seed: 6 })],
    [c.plinth, bond({ ramp: DRESSED, courses: 2, blocks: 2, joint: 0.014, bevel: 0.04, round: 0.04, base: -0.35, spread: 0.3, seed: 7 })],
    [c.castleWalk, bond({ ramp: RAMPS.castleWall, courses: 2, blocks: 2, joint: 0.012, bevel: 0.03, round: 0.03, base: 0.35, spread: 0.25, seed: 6 })],
    [c.castlePlinth, bond({ ramp: RAMPS.castleWall, courses: 2, blocks: 2, joint: 0.014, bevel: 0.04, round: 0.04, base: -0.2, spread: 0.3, seed: 7 })],
    [c.trim, boards(RAMPS.wood, 2, -0.3, 8)],
    [c.red, roofTiles(RAMPS.brick, 8, 6, 10)],
    [c.slate, roofTiles(RAMPS.slateBlue, 8, 5, 11)],
    [c.brown, roofTiles(RAMPS.wood, 8, 5, 12)],
    [c.green, roofTiles(RAMPS.slateTeal, 8, 5, 14)],
    [c.ridge, boards(RAMPS.brick, 3, -0.5, 15, true)],
    [c.chimney, bond({ ramp: RAMPS.brick, courses: 10, blocks: 4, joint: 0.01, bevel: 0.02, round: 0.02, base: -0.1, spread: 0.3, seed: 16 })],
    [c.door, door(false)], [c.doorArched, door(true)], [c.window, window], [c.shutter, shutter],
    [c.planter, planter], [c.bloom, bloom], [c.lantern, lantern], [c.banner, banner], [c.shaft, shaft],
    [c.marble, marble], [c.iron, iron], [c.slit, slit], [c.jet, jet],
  ]);
  for (let k = 0; k < SIGNS; k++) cells.set(c.sign + k, sign(k));
  return cells;
}

/** The town's glow atlas in the same layout: only windows and lanterns light up; everything else is black. */
export function townGlowCells(c: TownCellIds): Map<number, CellPaint> {
  const black = (): Rgb => [0, 0, 0];
  const cells = new Map<number, CellPaint>();
  for (let k = 0; k < 64; k++) cells.set(k, black);
  cells.set(c.window, windowGlow);
  cells.set(c.lantern, lanternGlow);
  return cells;
}
