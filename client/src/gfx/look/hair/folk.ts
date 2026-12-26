/**
 * Haircuts only townspeople have, so their chibis match their portraits: drawn like the players' (chibi.ts) and on the
 * same crown, with a soft hairline where they're off the brow. In fights they wear the player's cut their look names:
 * nothing here has a battle picture.
 */
import type { Art } from "../art.js";
import { hairArt } from "./chibi.js";
import { RINGLETS, SIDE_PARTED } from "./folk/bobs.js";
import { BRAID, FRINGED_BRAID } from "./folk/braids.js";
import { BALDING, CROPPED } from "./folk/close.js";
import { PARTED_TAIL } from "./folk/parted-tail.js";
import { SWEPT_BOB } from "./folk/swept-bob.js";
import { RAKED, SWEPT_LONG } from "./folk/swept.js";
import { HIGH_TAIL, LOW_TAIL } from "./folk/tails.js";

export const FOLK_CUTS = {
  cropped: hairArt(CROPPED, "soft"), balding: hairArt(BALDING, "soft"), raked: hairArt(RAKED, "soft"),
  sweptLong: hairArt(SWEPT_LONG, "soft"), sweptBob: hairArt(SWEPT_BOB, "soft"), partedTail: hairArt(PARTED_TAIL), highTail: hairArt(HIGH_TAIL, "soft"),
  lowTail: hairArt(LOW_TAIL), braid: hairArt(BRAID), fringedBraid: hairArt(FRINGED_BRAID),
  sideParted: hairArt(SIDE_PARTED), ringlets: hairArt(RINGLETS),
} as const satisfies Record<string, Art>;
export type FolkCut = keyof typeof FOLK_CUTS;
