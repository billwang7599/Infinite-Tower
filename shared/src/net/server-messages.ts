/** Server -> client messages: plain types, as the server is trusted. ARCHITECTURE.md's "Networking" has the flow. */
import type { Vec2 } from "../core/math.js";
import type { Vitals } from "../battle/player.js";
import type { EnemyId } from "../battle/defs.js";
import type { StepInput } from "../battle/input.js";
import type { FightSetup, PlayerSetup } from "../battle/fight/setup.js";
import type { FightSnapshot } from "../battle/fight/state.js";
import type { Character } from "../character/character.js";
import type { Gear, UseSpot } from "../items/gear.js";
import type { WornGear } from "../items/worn.js";
import type { CoinId } from "../items/coins.js";
import type { ItemCounts, ItemId, Rarity } from "../items/items.js";
import type { InscriptionId } from "../soul/inscriptions.js";
import type { BlessingGod, Faith } from "../soul/blessings.js";
import type { ChunkData } from "../world/chunks.js";
import type { NpcId, PlacedNpc, WorldLayout } from "../world/layout.js";
import type { PaceName } from "../weapons/pace.js";
import type { Skillbook, Word } from "../skills/skill.js";
import type { CoreState } from "../soul/core.js";
import type { SavedSettings } from "./client-messages.js";
import type { MsgOf } from "./handlers.js";

/** An overworld actor to draw. */
export interface ActorSnap {
  id: number;
  kind: EnemyId;
  x: number;
  z: number;
  vx: number;
  vz: number;
  facing: 1 | -1;
  /** Noticed you: "!". */
  alert: boolean;
}

/**
 * Another player on the overworld. `character` and `gear` (what they wear) come only the first time they're sent to
 * you, and whenever they change.
 */
export interface PlayerSnap {
  id: number;
  x: number;
  z: number;
  vx: number;
  vz: number;
  /** In a battle, or in its arena after winning it: frozen on the overworld. */
  fighting: boolean;
  /** In an undecided battle that would take another player: what the JOIN THE FIGHT prompt shows for. */
  joinable: boolean;
  character?: Character;
  gear?: WornGear;
}

export interface PileSnap {
  id: number;
  x: number;
  z: number;
}

/** `from`: the speaker's character name, stamped by the server. */
export interface ChatLine {
  from: string;
  text: string;
}

/** After trimming. */
export const MAX_CHAT_CHARS = 500;

export const MAX_GIVE_COUNT = 100;
export const MAX_ENCOUNTER_FOES = 8;

/** `busy`: `who` (null: you) is in another challenge already. */
export type ChallengeNews =
  | { kind: "sent"; to: string }
  | { kind: "received"; from: string }
  | { kind: "declined"; by: string }
  | { kind: "expired"; with: string }
  | { kind: "cancelled"; with: string }
  | { kind: "nobodyNear" }
  | { kind: "busy"; who: string | null };

export type QuestHalf = "main" | "side";

export type Tally = { item: ItemId; need: number } | { kills: number; need: number };

export interface LoreEntry {
  title: string;
  text: string;
}

export interface QuestView {
  id: string;
  title: string;
  half: QuestHalf;
  step: { text: string; hint: string; tally: Tally | null } | null;
  lore: LoreEntry[];
}

export type QuestNews =
  | { kind: "taken"; quest: string; step: string }
  | { kind: "tally"; quest: string; have: number; need: number }
  | {
    kind: "advanced"; quest: string; next: string | null; gained: ItemCounts; dropped: ItemCounts; lore: string[];
  };

export type CoreLoss = "fill" | "step" | null;

export type DialogueOffer =
  | { kind: "quest"; quest: string; title: string; step: string }
  | { kind: "deliver"; quest: string; item: ItemId; count: number }
  | { kind: "shop"; name: string }
  /** Opens like a shop. */
  | { kind: "haircut"; name: string }
  | { kind: "train"; foe: string };

/** Prices in copper. `price` is what the next one costs you (the first purchase there is cheaper than `fullPrice`). */
export interface ShopView {
  name: string;
  stock: { item: ItemId; price: number; fullPrice: number }[];
  /** What it pays for one of each thing it buys. */
  buys: Partial<Record<ItemId, number>>;
  carving?: { carve: Record<Rarity, CarvePrice>; remove: Record<Rarity, CarvePrice> };
  /** The barber's: any style and colour together. */
  haircut?: { price: number };
}

/** `essence`: monster essences of any kind, counted one each. */
export interface CarvePrice { copper: number; essence: number }

/** `onCloth`: some of what you got didn't fit in the bag. */
export type TradeNews =
  | { kind: "bought"; item: ItemId; price: number; onCloth: boolean }
  | { kind: "sold"; item: ItemId; count: number; price: number; onCloth: boolean }
  | { kind: "exchanged"; from: CoinId; to: CoinId; onCloth: boolean }
  | { kind: "carved"; inscription: InscriptionId; price: CarvePrice }
  | { kind: "uncarved"; inscription: InscriptionId; price: CarvePrice }
  | { kind: "haircut"; price: number; onCloth: boolean }
  | {
    kind: "refused";
    reason:
      | "tooPoor" | "noRoom" | "notSold" | "notBought" | "noCoins" | "noEssence" | "noSlot" | "carved" | "notCarved"
      | "sameHair";
  };

export type ServerMsg =
  /** `character` is null until the player has made one; the world comes only after that. `chat`: the last lines
   * said, oldest first. */
  | {
    t: "welcome"; vitals: Vitals; core: CoreState; settings: SavedSettings; character: Character | null;
    gear: Gear; knownWords: Word[]; skillbook: Skillbook; chat: ChatLine[]; questbook: QuestView[]; cheats: boolean;
    faith: Faith;
  }
  | { t: "character"; character: Character }
  /** Its tiles come a chunk at a time, in `chunks`, as you walk. */
  | { t: "world"; world: Omit<WorldLayout, "tiles">; me: Vec2 }
  | { t: "chunks"; chunks: ChunkData[] }
  | { t: "npcs"; npcs: PlacedNpc[]; traces: Vec2[] }
  /** 20 times a second, so only what moves (your HP too: it comes back on its own). */
  | { t: "state"; ack: number; me: Vec2; hp: number; actors: ActorSnap[]; players: PlayerSnap[]; piles: PileSnap[] }
  /** `source`: the actor that touched you, or null for tall grass. You're `setup.players[seat]`. */
  | {
    t: "encounter"; source: number | null; me: Vec2; seat: number; setup: FightSetup;
    joined?: { host: string; step: number; fight: FightSnapshot };
  }
  /** `lateSteps`: how late your inputs reach the server (the best since the last hash; negative: early), measured
   * on your input up to `heardStep` (client/src/modes/battle/pace.ts). */
  | { t: "battleHash"; step: number; hash: number; lateSteps: number; heardStep: number }
  /** The answer to `battleResync`, and once more as the fight is decided. */
  | { t: "battleSync"; step: number; fight: FightSnapshot; lateSteps: number; heardStep: number }
  /** Another player came in; a `battleSync` with them in it follows. */
  | { t: "battleJoined"; player: PlayerSetup }
  /** The other players' changes of input, as the server ran them, since the last of these. */
  | { t: "battleInputs"; inputs: { seat: number; changes: StepInput[] }[] }
  | { t: "challengeNews"; news: ChallengeNews }
  /** A line said anywhere on the server. `speaker`: you, their id among `state`'s players if they're in the
   * world (whether or not in view), or null. */
  | { t: "chat"; line: ChatLine; speaker: number | "you" | null }
  | { t: "chatRefused"; reason: "tooFast" | "tooLong" }
  | { t: "joinRefused"; reason: "nobodyNear" | "full" | "duel" | "spar" }
  /** Using what's at `at` has started (its `useTime`, then `itemUsed`), or null: it stopped, nothing used. */
  | { t: "using"; at: UseSpot | null }
  | { t: "itemUsed"; item: ItemId; vitals: Vitals; gear: Gear }
  | { t: "gear"; gear: Gear }
  | { t: "rested"; vitals: Vitals }
  | { t: "padBound"; already: boolean }
  | { t: "core"; core: CoreState; vitals: Vitals; brokeThrough: boolean }
  /** `blessed`: the gods whose blessing this change brought. */
  | { t: "faith"; faith: Faith; gained: Faith; blessed: BlessingGod[] }
  | { t: "dialogue"; npc: NpcId; trace: boolean; lines: readonly string[]; offer: DialogueOffer | null }
  | { t: "questbook"; quests: QuestView[]; news: QuestNews[] }
  /** A shop opened (`openShop`): beside the bag, or the barber's own screen, or null: it closed. */
  | { t: "shop"; shop: ShopView | null }
  | { t: "trade"; news: TradeNews; gear: Gear; shop: ShopView }
  /**
   * Dev cheats' answers. `given`: `count` of `item` packed into the bag, `left` that didn't fit; `from`, the giver's
   * name when another player gave it. `gave`: the giver's answer for a give to another player (`to`, their username).
   * `giveRefused`: nobody by that username is online and in the world.
   */
  | { t: "healed"; vitals: Vitals }
  | { t: "given"; item: ItemId; count: number; left: number; gear: Gear; from?: string }
  | { t: "gave"; to: string; item: ItemId; count: number; left: number }
  | { t: "giveRefused"; to: string }
  | { t: "invulnerable"; on: boolean }
  | { t: "keepInventory"; on: boolean }
  | { t: "pace"; pace: PaceName }
  | { t: "noQuest" }
  | { t: "skillbook"; skillbook: Skillbook }
  /** Sent while you're still in the arena. `lost`: what a death dropped. `afterFightMs`: how long the arena
   * stays open for its drops after a win, or null if it's over for you. `duel`: the opponent's name, after a duel;
   * `spar`: the foe's, after a training fight. */
  | {
    t: "battleResult"; won: boolean; me: Vec2; vitals: Vitals; lost: ItemCounts; gear: Gear;
    skillbook: Skillbook; afterFightMs: number | null; core: CoreState; coreLost: CoreLoss; duel?: string;
    spar?: string;
  }
  /** After a win, the drops lying in the arena (metres), each time they change. */
  | { t: "arenaDrops"; piles: PileSnap[] }
  /** The arena's time after a win ran out: you're back on the overworld. */
  | { t: "arenaClosed" }
  | { t: "pong"; id: number };

/** `ServerMsgOf<"state">`. */
export type ServerMsgOf<T extends ServerMsg["t"]> = MsgOf<ServerMsg, T>;

/** Why the server closed the socket, besides the standard codes. */
export const CLOSE_CODES = {
  /** The same account joined from another tab or browser; the newer one plays. */
  replaced: 4000,
  /** No (or an expired) login cookie. */
  notLoggedIn: 4001,
  full: 4002,
  saveReset: 4003,
  idle: 4004,
  /** Loading the player's save failed (WebSocket's "internal error"). */
  loadFailed: 1011,
} as const;
