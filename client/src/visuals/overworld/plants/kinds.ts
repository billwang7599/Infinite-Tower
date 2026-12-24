import type { ByTier } from "../../quality.js";
import type { Form } from "./form.js";
import { cloverForm, dryTuftForm, lawnForm, MEADOW_STAND, REED_STAND, seedGrassForm, standForm, STRAW_STAND, type LawnShape } from "./grassForm.js";
import { FLOWERS, flowerForm, weedForm } from "./flowerForm.js";
import { BERRY_BUSH, bushForm, fernForm, HEDGE_BUSH, MUSHROOMS, mushroomForm } from "./leafForm.js";
import type { Reach } from "./thinning.js";

/** Tall grass, three ways: a meadow's, Mistwood's reeds and the quarry's straw. */
export const STANDS = { meadow: MEADOW_STAND, reed: REED_STAND, straw: STRAW_STAND } as const;
export type StandKind = keyof typeof STANDS;

/** What grows among the grass, each drawn from one form. */
export const FLORA = {
  clover: () => cloverForm(5), seedGrass: () => seedGrassForm(6), weed: () => weedForm(7), dryTuft: () => dryTuftForm(8),
  bush: () => bushForm(HEDGE_BUSH, 9), berryBush: () => bushForm(BERRY_BUSH, 10), fern: () => fernForm(11),
  flower0: () => flowerForm(FLOWERS[0]!, 21), flower1: () => flowerForm(FLOWERS[1]!, 22),
  flower2: () => flowerForm(FLOWERS[2]!, 23), flower3: () => flowerForm(FLOWERS[3]!, 24),
  mushroom0: () => mushroomForm(MUSHROOMS[0]!, 31), mushroom1: () => mushroomForm(MUSHROOMS[1]!, 32), mushroom2: () => mushroomForm(MUSHROOMS[2]!, 33),
} as const satisfies Record<string, () => Form>;
export type FloraKind = keyof typeof FLORA;

export interface PlantCost {
  /** The lawn: patches a tile over a whole lawn, each patch's blades, and how they thin with distance. */
  lawn: { perTile: number; shape: LawnShape; reach: Reach };
  /** More of it round the eye alone, in cells of CLOSE_TILES. */
  close: { perTile: number; shape: LawnShape; reach: Reach } | null;
  /** Tall grass, patches a tile: seen from further, since it's where monsters hide. */
  stand: { perTile: number; segments: number; reach: Reach };
  /** The rest: the share of it that grows, and how far off it's seen. */
  flora: { share: number; reach: Reach };
}

export const CLOSE_TILES = 8;

export const PLANT_COST: ByTier<PlantCost> = {
  low: {
    lawn: { perTile: 1.5, shape: { blades: 14, segments: 2, width: 0.045 }, reach: { from: 5, to: 17, curve: 1 } }, close: null,
    stand: { perTile: 3.5, segments: 2, reach: { from: 12, to: 40, curve: 1.4 } }, flora: { share: 0.6, reach: { from: 10, to: 26, curve: 1 } },
  },
  medium: {
    lawn: { perTile: 3.5, shape: { blades: 16, segments: 2, width: 0.036 }, reach: { from: 8, to: 24, curve: 1 } }, close: null,
    stand: { perTile: 6, segments: 3, reach: { from: 14, to: 46, curve: 1.4 } }, flora: { share: 0.8, reach: { from: 14, to: 32, curve: 1 } },
  },
  high: {
    lawn: { perTile: 7, shape: { blades: 24, segments: 2, width: 0.024 }, reach: { from: 9, to: 32, curve: 1 } },
    close: { perTile: 12, shape: { blades: 26, segments: 3, width: 0.018 }, reach: { from: 5, to: 14, curve: 1 } },
    stand: { perTile: 9, segments: 4, reach: { from: 16, to: 54, curve: 1.4 } }, flora: { share: 1, reach: { from: 18, to: 38, curve: 1 } },
  },
  ultra: {
    lawn: { perTile: 7, shape: { blades: 18, segments: 2, width: 0.03 }, reach: { from: 12, to: 38, curve: 1 } },
    close: { perTile: 13, shape: { blades: 20, segments: 4, width: 0.024 }, reach: { from: 7, to: 18, curve: 1 } },
    stand: { perTile: 13, segments: 4, reach: { from: 20, to: 62, curve: 1.4 } }, flora: { share: 1, reach: { from: 22, to: 46, curve: 1 } },
  },
};

const forms = new Map<string, Form>();
const kept = (key: string, make: () => Form): Form => {
  let form = forms.get(key);
  if (!form) forms.set(key, form = make());
  return form;
};

export const lawnOf = (shape: LawnShape): Form => kept(`lawn-${shape.blades}-${shape.segments}-${shape.width}`, () => lawnForm(shape, 3));
export const standOf = (kind: StandKind, segments: number): Form => kept(`${kind}-${segments}`, () => standForm(STANDS[kind], segments, 4));
export const floraOf = (kind: FloraKind): Form => kept(kind, FLORA[kind]);
