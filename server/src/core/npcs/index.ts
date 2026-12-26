import type { EnemyId, Heading, ItemCounts, NpcId, Vec2 } from "@infinite-tower/shared";
import type { Quests } from "../content/quests.js";
import type { ShopId } from "../content/shops.js";
import type { When } from "../game/story.js";
import { inRegion } from "../world/index.js";
import { APOTHECARY } from "./apothecary.js";
import { BARBER } from "./barber.js";
import { BRAM } from "./bram.js";
import { BURNER } from "./burner.js";
import { BUTCHER } from "./butcher.js";
import { CARVER } from "./carver.js";
import { CAPTAIN } from "./captain.js";
import { CHANGER } from "./changer.js";
import { CHRONICLER } from "./chronicler.js";
import { COOK } from "./cook.js";
import { CORWIN } from "./corwin.js";
import { FOREMAN } from "./foreman.js";
import { GROCER } from "./grocer.js";
import { HERALD } from "./herald.js";
import { HERBALIST } from "./herbalist.js";
import { HOLLIS } from "./hollis.js";
import { ILSE } from "./ilse.js";
import { INNKEEPER } from "./innkeeper.js";
import { KING } from "./king.js";
import { MAREN } from "./maren.js";
import { PRIEST } from "./priest.js";
import { SCAVENGER } from "./scavenger.js";
import { SMITH } from "./smith.js";
import { TAMSIN } from "./tamsin.js";
import { TOBIN } from "./tobin.js";

/** What the player's hands hold: a weapon in either, none in either, or no weapon carried anywhere at all. */
export type Hands = "armed" | "empty" | "weaponless";

export interface Talk {
  when?: When;
  /** Said only when the player's hands are so ("empty" holds for the weaponless too). */
  hands?: Hands;
  lines: readonly string[];
  offer?: { start: string } | { deliver: string } | { shop: ShopId } | { train: EnemyId };
  /** Handed over whenever this is said. */
  gives?: ItemCounts;
}

export interface Trace {
  at: Vec2;
  lines: readonly string[];
}

/** Spots are written in `region`'s own tiles; `NPCS` holds them in world tiles. */
export interface Stop {
  when?: When;
  region: string;
  at: Vec2;
  heading: Heading;
  talk: readonly Talk[];
  /** Lies here for a player who sees the NPC at a stop listed before this one: one it has moved on to. */
  trace?: Trace;
}

/**
 * Each player sees an NPC at its first stop whose condition holds, saying the first talk there that holds: so its
 * stops are listed latest first.
 */
export interface Npc {
  quests?: Quests;
  stops: readonly Stop[];
}

const inWorld = (npc: Npc): Npc => ({
  ...npc,
  stops: npc.stops.map((stop) => ({
    ...stop,
    at: inRegion(stop.region, stop.at),
    ...stop.trace && { trace: { ...stop.trace, at: inRegion(stop.region, stop.trace.at) } },
  })),
});

const WRITTEN: Record<NpcId, Npc> = {
  hollis: HOLLIS,
  maren: MAREN,
  tobin: TOBIN,
  corwin: CORWIN,
  ilse: ILSE,
  herald: HERALD,
  grocer: GROCER,
  apothecary: APOTHECARY,
  smith: SMITH,
  changer: CHANGER,
  bram: BRAM,
  captain: CAPTAIN,
  cook: COOK,
  tamsin: TAMSIN,
  chronicler: CHRONICLER,
  priest: PRIEST,
  foreman: FOREMAN,
  scavenger: SCAVENGER,
  herbalist: HERBALIST,
  burner: BURNER,
  king: KING,
  innkeeper: INNKEEPER,
  carver: CARVER,
  butcher: BUTCHER,
  barber: BARBER,
};

export const NPCS = Object.fromEntries(
  Object.entries(WRITTEN).map(([id, npc]) => [id, inWorld(npc)]),
) as Record<NpcId, Npc>;
