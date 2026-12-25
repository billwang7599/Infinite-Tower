/**
 * Worn things big enough to see on the overworld's chibi: hats on the hair, a pack on the back, a quiver at the hip.
 * Hand-drawn grids against the one avatar everyone wears (PLAYER_LOOK), each way the chibi faces. Letters are
 * tones of the piece's materials (the legends below); "." is left alone.
 */
import type { ItemId } from "@infinite-tower/shared";
import { ink, type Art, type ChibiFacing, type Draw, type Layer } from "../art.js";
import { BASE, DEEP, LIGHT, SHADOW, SHINE, type Ink } from "../pixels.js";

type Legend = Readonly<Record<string, Ink>>;

/** A grid, its top left at (x, y). */
const grid = (x: number, y: number, rows: readonly string[], legend: Legend): Draw =>
  (pen) => pen.grid(x, y, rows, legend);

// A tone lighter than the cap's bag picture: on the overworld it sits on dark hair, under the scene's light.
const FUR: Legend = {
  l: ink("greyfur", SHINE), b: ink("greyfur", LIGHT), s: ink("greyfur", BASE), d: ink("greyfur", SHADOW),
  w: ink("fat", LIGHT), x: ink("fat", BASE),
};
const FELT: Legend = {
  l: ink("oxblood", LIGHT), b: ink("oxblood", BASE), s: ink("oxblood", SHADOW), d: ink("oxblood", DEEP),
  w: ink("fat", SHINE), x: ink("fat", LIGHT), y: ink("fat", BASE),
};
const PACK: Legend = {
  l: ink("canvas", LIGHT), b: ink("canvas", BASE), s: ink("canvas", SHADOW), d: ink("canvas", DEEP),
  t: ink("leather", BASE), u: ink("canvas", SHADOW), k: ink("brass", LIGHT),
};
const TUBE: Legend = {
  t: ink("leather", BASE), u: ink("leather", LIGHT), s: ink("leather", SHADOW), w: ink("fat", LIGHT),
  r: ink("root", BASE),
};

// A soft knitted cap over the crown, its bobble on top; the hair shows under it.
const CAP_FRONT = [
  ".......xw.......",
  ".....bbxxbb.....",
  "...lllbbbbbbb...",
  "..llbbbbbbbbbs..",
  ".lbbbbbbbbbbbss.",
  ".sdsdsdsdsdsdsd.",
];
const CAP_SIDE = [
  "......xw.......",
  "....bbxxbbb....",
  "..llbbbbbbbbs..",
  ".lbbbbbbbbbbss.",
  "lbbbbbbbbbbbbss",
  "dsdsdsdsdsdsdsd",
];

// A wide red hat, its plume swept back over the near side.
const HAT_FRONT = [
  "................ww..",
  "......bbbbbbb..wx...",
  ".....lbbbbbbbsxy....",
  ".....lbbbbbbbbys....",
  ".....ddddddddddd....",
  "..lbbbbbbbbbbbbbbs..",
  "..ssssssssssssssss..",
];
const HAT_SIDE = [
  "...............ww...",
  ".....bbbbbbbb.wx....",
  "....lbbbbbbbbxy.....",
  "....lbbbbbbbbys.....",
  "....dddddddddds.....",
  ".lbbbbbbbbbbbbbbbbs.",
  ".ssssssssssssssssss.",
];

// From behind the sack covers the back; from the front only its straps and its top past the shoulders show.
const PACK_BACK = [
  "..dddddd..",
  ".lbbbbbbs.",
  "lbbbttbbbs",
  "lbbbkkbbbs",
  "lbbbbbbbbs",
  "lbbbbbbbbs",
  ".sbbbbbbs.",
  "..ssssss..",
];
/** A quarter from behind: its near side in shadow, then its face. */
const PACK_BACK_QUARTER = [
  "..dddddd.",
  ".slbbbbbs",
  "sslbttbbs",
  "sslbkkbbs",
  "sslbbbbbs",
  "sslbbbbbs",
  ".slbbbbs.",
  "..ssssss.",
];
const PACK_STRAPS = [
  "u....u",
  "u....u",
  "t....t",
];
const PACK_SIDE = [
  "dds.",
  "lbbs",
  "lbbs",
  "lbbs",
  "lbbs",
  "lbbs",
  "sss.",
];

// A leather tube at the left hip, the fletchings over its mouth.
const QUIVER = [
  "w.w",
  "rwr",
  "uts",
  "uts",
  "uts",
  "uts",
  ".s.",
];

type Pieces = Partial<Record<ChibiFacing, Partial<Record<Layer, Draw>>>>;
const art = (chibi: Pieces): Art => ({ chibi });

/** Every worn (not held) thing the overworld shows. */
export const CLOTHES: Readonly<Record<string, Art>> = {
  "wool-cap": art({
    front: { headwear: grid(8, 0, CAP_FRONT, FUR) },
    frontQuarter: { headwear: grid(9, 0, CAP_SIDE, FUR) },
    backQuarter: { headwear: grid(9, 0, CAP_SIDE, FUR) },
    back: { headwear: grid(8, 0, CAP_FRONT, FUR) },
    side: { headwear: grid(9, 0, CAP_SIDE, FUR) },
  }),
  "feathered-hat": art({
    front: { headwear: grid(6, 1, HAT_FRONT, FELT) },
    frontQuarter: { headwear: grid(7, 1, HAT_FRONT, FELT) },
    backQuarter: { headwear: grid(7, 1, HAT_FRONT, FELT) },
    back: { headwear: grid(6, 1, HAT_FRONT, FELT) },
    side: { headwear: grid(7, 1, HAT_SIDE, FELT) },
  }),
  "canvas-backpack": art({
    front: { torsowear: grid(13, 20, PACK_STRAPS, PACK) },
    frontQuarter: { hairBack: grid(20, 19, PACK_SIDE, PACK), torsowear: grid(12, 20, PACK_STRAPS, PACK) },
    backQuarter: { armwear: grid(14, 19, PACK_BACK_QUARTER, PACK) },
    back: { armwear: grid(11, 19, PACK_BACK, PACK) },
    side: { armwear: grid(19, 19, PACK_SIDE, PACK) },
  }),
  "training-quiver": art({
    front: { armwear: grid(21, 22, QUIVER, TUBE) },
    frontQuarter: { armwear: grid(20, 22, QUIVER, TUBE) },
    backQuarter: { armwear: grid(9, 22, QUIVER, TUBE) },
    back: { armwear: grid(8, 22, QUIVER, TUBE) },
    side: { armwear: grid(15, 22, QUIVER, TUBE) },
  }),
} satisfies Partial<Record<ItemId, Art>>;

/** The same on the hip away from us, a quarter turned: past the body, behind it. */
export const FAR_HIP: Readonly<Record<string, Art>> = {
  "training-quiver": art({
    frontQuarter: { hairBack: grid(9, 22, QUIVER, TUBE) },
    backQuarter: { hairBack: grid(20, 22, QUIVER, TUBE) },
  }),
} satisfies Partial<Record<ItemId, Art>>;
