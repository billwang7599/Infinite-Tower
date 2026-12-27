import type { Theme } from "@infinite-tower/shared";
import type { CardBurst, Rgb } from "./recipes.js";

/**
 * What a foot kicks up from each land's ground: splashes and a ripple in the bogs, leaves in the fields, grit in the
 * quarry, pale dust on the city's flags. `kick` is a dodge or lunge setting off, `land` coming down, `charge` a
 * boar's run (a clod every so often).
 */
export type Kick = "kick" | "land" | "charge";

export interface FloorStyle { puff: CardBurst; bits: CardBurst | null; ripple: CardBurst | null }

const puff = (colour: Rgb, count: number): CardBurst => ({
  shape: "puff", colour, fromM: 0.1, toM: 0.26, lifeS: 0.55, count, matte: true, speedMps: 1.3, gravityMps2: 0.3,
});

const STYLES = {
  turf: {
    puff: puff([0.5, 0.45, 0.33], 3),
    bits: {
      shape: "shard", colour: [0.42, 0.55, 0.2], fromM: 0.09, toM: 0.07, lifeS: 0.9, count: 5, matte: true,
      speedMps: 1.8, gravityMps2: -2.2,
    },
    ripple: null,
  },
  flags: { puff: puff([0.72, 0.68, 0.6], 4), bits: null, ripple: null },
  bog: {
    puff: puff([0.4, 0.45, 0.42], 1),
    bits: {
      shape: "dot", colour: [0.62, 0.78, 0.8], fromM: 0.07, toM: 0.04, lifeS: 0.5, count: 7, speedMps: 2.4,
      gravityMps2: -9,
    },
    ripple: { shape: "ring", colour: [0.55, 0.7, 0.72], fromM: 0.2, toM: 0.9, lifeS: 0.6, count: 1, flat: true },
  },
  grit: {
    puff: puff([0.66, 0.62, 0.56], 3),
    bits: {
      shape: "dot", colour: [0.5, 0.47, 0.42], fromM: 0.04, toM: 0.03, lifeS: 0.5, count: 8, matte: true,
      speedMps: 2.6, gravityMps2: -9,
    },
    ripple: null,
  },
} satisfies Record<string, FloorStyle>;

export const FLOOR_STYLES: Record<Theme, FloorStyle> = {
  "grass-field": STYLES.turf, orchard: STYLES.turf, mere: STYLES.turf, moor: STYLES.turf,
  mistwood: STYLES.bog, loomsend: STYLES.flags, kingdom: STYLES.flags, quarry: STYLES.grit,
};

/** How strong a kick is drawn, as a share of the floor style's counts and sizes. */
export const KICK_SHARE: Record<Kick, number> = { kick: 1, land: 1.3, charge: 0.5 };

/** A boar's charge throws a clod this often (s). */
export const CHARGE_CLOD_TIME = 0.08;

export const floorStyle = (land: Theme | undefined): FloorStyle => FLOOR_STYLES[land ?? "kingdom"];
