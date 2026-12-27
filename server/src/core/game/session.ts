/**
 * One connected player's game: what they have, and where they are (their overworld, or a battle). Its public methods
 * are what a player can ask for, one per message. Not to be confused with a login session (core/accounts).
 */
import {
  addFaith, blessingsOf, chunkData, chunkKey, chunksNear, CHUNK_SEND_TILES, CLOSE_CODES, coreStats, distXZ, emptyCloth,
  farChunks, finishUse, FIXED_DT, gearBurden, grownVitals, headingToward, Health, heldIn, hpRegenPerSec, JOIN_RANGE_TILES, maxHpOf,
  moveGear, nearCampfire, NO_PILE, overworldPace, placePoint, roundTo, sameWorn, shedUnwieldable, skillOf, Stamina,
  staminaMaxOf, startUse, stepUse, takeBackPoint, validateSkill, wornGear, type Bag, type Burden, type Character, type ChunkData, type Cheat,
  type CoinId, type CoreState, type Entity, type Faith, type Gear, type God, type Hair, type Heading, type InscriptionId, type ItemId,
  type SavedSettings, type ShownStat, type Skill, type Skillbook, type Spot, type StepInput, type Stats, type UseSpot,
  type Using, type Vec2, type Vitals, type Word, DEFAULT_PACE, type PaceName,
} from "@infinite-tower/shared";
import { takeCore } from "@infinite-tower/shared/fight";
import { fullVitals, newPlayer } from "../content/player.js";
import type { ShopId } from "../content/shops.js";
import { LAG_SLACK_TILES } from "../overworld/interact.js";
import type { Overworld } from "../overworld/overworld.js";
import { getRegion, wakeRegion } from "../world/index.js";
import { flowOf, regionOf } from "../world/world.js";
import type { Account, PlayerLink, PlayerSave } from "../ports.js";
import { arenaPileInView, arenaPiles, joinBattle, resumeBattle, startBattle, type Battle } from "./battle.js";
import type { Chat } from "./chat.js";
import { runCheat } from "./cheats.js";
import type { Duels } from "./duels.js";
import { carveSigil, removeInscription } from "./carving.js";
import { cutHair } from "./haircut.js";
import { buy, exchange, openShop, sell } from "./shop.js";
import { stateMsg, type Introduced } from "./snapshot.js";
import { progressStory, questbookOf, type Story } from "./story.js";
import { handOver, placeFor, takeQuest, talkTo, trainingInView, type Placed } from "./talk.js";
import { startTraining } from "./training.js";
import type { Uniques } from "./uniques.js";

/** 20 a second. */
const STATE_EVERY_TICKS = 3;
/** Small changes (settings, the bag) are written at most this often, so a client can't hammer the database. */
const SAVE_SOON_MS = 1000;

interface Walking { overworld: Overworld; me: Entity }

export interface Others {
  online(): Iterable<GameSession>;
  duels: Duels;
  chat: Chat;
  uniques: Uniques;
}

export function nearestOtherSession(
  from: GameSession, sessions: Iterable<GameSession>, rangeTiles: number, wanted: (s: GameSession) => boolean,
): GameSession | null {
  const at = from.overworld.playerPos(from.me);
  let best: { session: GameSession; dist: number } | null = null;
  for (const session of sessions) {
    if (session === from || !session.inWorld || session.overworld !== from.overworld || !wanted(session)) continue;
    const dist = distXZ(at, session.overworld.playerPos(session.me));
    if (dist <= rangeTiles && (!best || dist < best.dist)) best = { session, dist };
  }
  return best?.session ?? null;
}

/** In an undecided battle that would take another player (the rules are the room's own). */
const openToJoin = (s: GameSession): boolean => {
  const battle = s.liveBattle;
  return battle !== null && battle.room.refusal === null;
};

export class GameSession {
  battle: Battle | null = null;
  vitals: Vitals;
  settings: SavedSettings;
  /** The way they look on the overworld, quarter turns right from north. */
  lookTurns = 0;
  character: Character | null;
  skillbook: Skillbook;
  /** Kept on death, like the words they know. */
  story: Story;
  placed: Placed = { npcs: [], traces: [] };
  shop: ShopId | null = null;
  shopsBought: ShopId[];
  pad: string;
  faith: Faith;
  invulnerable = false;
  keepInventory = false;
  /** The sword pace of fights this player starts: brisk, the game's, unless they chose another with cheats on. */
  pace: PaceName = DEFAULT_PACE;
  private held: Gear;
  private soul: CoreState;
  private readonly knownWords: Word[];
  private ticks = 0;
  private saveTimer: ReturnType<typeof setTimeout> | null = null;
  private walking: Walking | null = null;
  /** Woke on the pad after a loss, so leaving the battle gives the longer grace. */
  private wokeOnPad = false;
  private readonly introduced: Introduced = new Map();
  private pileOpen: Entity | null = null;
  private using: Using | null = null;
  private readonly sentChunks = new Set<string>();
  /** The region they were last in: walking into another places the NPCs again. */
  private regionId: string | null = null;
  private wasReset = false;
  /** Their connection dropped mid-fight: when their seat stops being held for them, as Date.now(); else null. */
  private heldUntilMs: number | null = null;

  constructor(
    readonly account: Account,
    private current: PlayerLink,
    private readonly cheats: boolean,
    saved: PlayerSave,
    private readonly persist: (data: PlayerSave) => void,
    private readonly overworldOf: () => Overworld,
    private readonly others: Others,
  ) {
    this.settings = saved.settings;
    this.lookTurns = saved.settings.camera?.overworldTurns ?? 0;
    this.character = saved.character;
    const { bag, pack, quiver, equipment } = saved;
    this.held = { bag, pack, quiver, cloth: emptyCloth(), pile: NO_PILE, equipment };
    this.gear = this.held;
    this.knownWords = saved.knownWords;
    this.skillbook = saved.skillbook;
    this.story = saved.story;
    this.shopsBought = saved.shopsBought;
    this.faith = saved.faith;
    this.pad = wakeRegion(saved.pad);
    this.soul = saved.core;
    // A save's vitals are kept within the bars (one from when the bar was bigger, or edited by hand).
    const within = (value: number, max: number) => Math.max(0, Math.min(value, max));
    this.vitals = {
      hp: within(saved.vitals.hp, maxHpOf(this.stats)),
      stamina: within(saved.vitals.stamina, staminaMaxOf(this.stats)),
    };
  }

  /** Their connection: a new one replaces it when they come back to a fight. */
  get link(): PlayerLink { return this.current; }

  /** Its weight sets how fast they walk the overworld. */
  get gear(): Gear { return this.held; }
  set gear(gear: Gear) {
    this.held = gear;
    this.updatePace();
    this.updateWorn();
  }

  get core(): CoreState { return this.soul; }
  set core(core: CoreState) {
    this.soul = core;
    this.updatePace();
  }

  get stats(): Stats { return coreStats(this.soul); }

  get uniques(): Uniques { return this.others.uniques; }

  get bag(): Bag { return this.held.bag; }
  set bag(bag: Bag) { this.gear = { ...this.held, bag }; }

  get burden(): Burden { return gearBurden(this.held, this.stats); }

  /** Sends `welcome`, then puts the player in the world, unless they have no character yet. */
  start(): void {
    this.welcome();
    if (this.character) this.enterWorld();
  }

  private welcome(): void {
    this.link.send({
      t: "welcome", vitals: this.vitals, core: this.core, settings: this.settings,
      character: this.character, gear: this.gear, knownWords: this.knownWords, skillbook: this.skillbook,
      chat: this.others.chat.recent(), questbook: questbookOf(this.story), cheats: this.cheats, faith: this.faith,
    });
  }

  /** Their connection dropped mid-fight: the fighter stands there, still in it, until `untilMs` (Date.now()). */
  holdSeat(untilMs: number): void {
    const battle = this.liveBattle;
    if (!battle) return;
    this.heldUntilMs = untilMs;
    battle.room.away(battle.seat);
    this.save();
  }

  get away(): boolean { return this.heldUntilMs !== null; }

  /** Away, and no longer held: the time ran out, or the fight ended without them. */
  get holdOver(): boolean {
    return this.heldUntilMs !== null && (Date.now() >= this.heldUntilMs || this.liveBattle === null);
  }

  /** Can wait for them: in a fight still on, and not closed by a save reset. */
  get holdable(): boolean { return this.liveBattle !== null && !this.wasReset; }

  /**
   * Back on a new link (after a drop, or from another tab) while their fight is still on: the game as it is, then the
   * fight where it stands, and they play their seat again.
   */
  resume(link: PlayerLink): void {
    const battle = this.liveBattle;
    if (!battle || !this.walking) return;
    this.current = link;
    this.heldUntilMs = null;
    this.welcome();
    this.sendWorld();
    resumeBattle(this, battle);
  }

  input(seq: number, moveX: number, moveZ: number, look?: number): void {
    if (look !== undefined) this.lookTurns = look;
    if (!this.inOverworld) return;
    if (moveX !== 0 || moveZ !== 0) this.closeBag();
    this.overworld.input(this.me, seq, moveX, moveZ);
  }

  battleInput(upTo: number, inputs: readonly StepInput[]): void {
    const battle = this.arena;
    if (!battle) return;
    const known = new Set(this.knownWords);
    const unknown = (skill: Skill | undefined) => skill !== undefined && validateSkill(skill, known).length > 0;
    const unchantable = (words: readonly Word[]) => {
      const chanted = skillOf(words);
      return words.length > 0 && (chanted === null || unknown(chanted));
    };
    const allowed = inputs.map((input) => ({
      ...input,
      cast: unknown(input.cast ?? undefined) ? null : input.cast,
      chantWords: input.chantWords && unchantable(input.chantWords) ? null : input.chantWords,
      write: unknown(input.write?.skill) ? null : input.write,
    }));
    battle.room.input(battle.seat, upTo, allowed);
  }

  battleResync(): void {
    const battle = this.arena;
    if (battle) battle.room.resync(battle.seat);
  }

  /** Ignored mid-fight. */
  leaveBattle(): void {
    const battle = this.battle;
    if (!battle?.over) return;
    battle.room.leave(battle.seat);
    this.closeBag();
    this.battle = null;
    this.overworld.endFight(this.me, this.overworld.map.safeTime);
    if (this.wokeOnPad) this.overworld.wake(this.me, this.wakingWay);
    this.wokeOnPad = false;
  }

  /** The way they face as they wake: out over their pad's view, as their camera does. */
  private get wakingWay(): Heading {
    return headingToward(getRegion(this.pad).view);
  }

  get region(): string {
    return regionOf(this.overworld.map, this.overworld.playerPos(this.me)).id;
  }

  /** Lost a fight: the overworld gives the wake time's grace when they leave it. */
  wakeOnPad(): Vec2 {
    this.wokeOnPad = true;
    const { spawn } = getRegion(this.pad);
    this.overworld.place(this.me, spawn);
    this.sendChunks(spawn);
    return spawn;
  }

  /**
   * Gone for good: closed, kicked, or not back in time. Mid-fight, outcome.ts's LEAVING_LOSES says what that costs.
   */
  disconnect(): void {
    this.heldUntilMs = null;
    const battle = this.battle;
    if (battle) battle.room.leave(battle.seat);
    this.walking?.overworld.leave(this.walking.me);
    this.walking = null;
    this.save();
  }

  challenge(): void {
    this.acted();
    this.others.duels.challenge(this);
  }

  answerChallenge(accept: boolean): void {
    if (accept) this.acted();
    this.others.duels.answer(this, accept);
  }

  chat(text: string): void {
    this.others.chat.say(this, text);
  }

  joinBattle(): void {
    this.acted();
    if (!this.inOverworld) return;
    const reach = JOIN_RANGE_TILES + LAG_SLACK_TILES;
    // An open fight first, so a duel or a full fight beside it doesn't hide it; else the nearest refuses with why.
    const host = nearestOtherSession(this, this.others.online(), reach, openToJoin)
      ?? nearestOtherSession(this, this.others.online(), reach, (s) => s.liveBattle !== null);
    if (host) joinBattle(this, host);
    else this.link.send({ t: "joinRefused", reason: "nobodyNear" });
  }

  /** The online player with this username (any case), or null. */
  onlineByUsername(username: string): GameSession | null {
    const wanted = username.toLowerCase();
    for (const s of this.others.online()) if (s.account.username.toLowerCase() === wanted) return s;
    return null;
  }

  cheat(cheat: Cheat): void {
    if (this.cheats) runCheat(this, cheat);
  }

  /** Only once: a character is kept for good. */
  setCharacter(character: Character): void {
    if (this.character) return;
    this.character = character;
    this.save();
    this.link.send({ t: "character", character });
    if (!this.walking) this.enterWorld();
  }

  /** Only for a character from before hair was a choice, and only once. */
  setHair(hair: Hair): void {
    if (this.character && !this.character.hair) this.wearHair(hair);
  }

  /** Saved at once and shown to everyone near. */
  wearHair(hair: Hair): void {
    if (!this.character) return;
    const character = this.character = { ...this.character, hair };
    this.save();
    if (this.walking) this.overworld.playerData(this.me).character = character;
    this.link.send({ t: "character", character });
  }

  /** Refills HP and stamina, if the server's copy of you is standing by a campfire. */
  rest(): void {
    this.acted();
    if (!this.inOverworld) return;
    if (!nearCampfire(this.overworld.map.layout, this.overworld.playerPos(this.me), LAG_SLACK_TILES)) return;
    const full = fullVitals(this.stats);
    if (full.hp !== this.vitals.hp || full.stamina !== this.vitals.stamina) {
      this.vitals = full;
      this.save();
    }
    this.link.send({ t: "rested", vitals: this.vitals });
  }

  bindPad(): void {
    this.acted();
    if (!this.inOverworld) return;
    const pad = this.overworld.padInView(this.me);
    if (pad === null) return;
    const already = this.pad === pad;
    this.pad = pad;
    if (!already) this.save();
    this.link.send({ t: "padBound", already });
  }

  useItem(at: UseSpot): void {
    this.acted();
    if ((!this.inOverworld && !this.afterFight) || this.using) return;
    this.using = startUse(this.gear[at.in], at, this.useTarget());
    if (this.using) this.link.send({ t: "using", at });
  }

  get busyUsing(): boolean { return this.using !== null; }

  openShop(): void {
    this.acted();
    openShop(this);
  }

  buy(item: ItemId): void {
    buy(this, item);
  }

  sell(at: UseSpot, count: number): void {
    sell(this, at, count);
  }

  exchange(from: CoinId, to: CoinId): void {
    exchange(this, from, to);
  }

  carve(at: UseSpot): void {
    carveSigil(this, at);
  }

  uncarve(inscription: InscriptionId): void {
    removeInscription(this, inscription);
  }

  haircut(hair: Hair): void {
    cutHair(this, hair);
  }

  /**
   * Taking from the pile they have open is first come first served: the overworld's copy is the one taken from. In
   * the arena after a win there's no cloth.
   */
  moveItem(from: Spot, to: Spot, turned: boolean): void {
    const inArena = this.afterFight !== null;
    if (!this.inOverworld && !inArena) return;
    this.followPile();
    const onCloth = from.in === "cloth" || to.in === "cloth";
    const refused = this.using || (inArena && onCloth);
    const moved = refused ? null : moveGear(this.gear, from, to, turned, this.stats.strength);
    if (moved) {
      this.gear = moved;
      if (from.in === "pile" && this.pileOpen !== null) this.overworld.setPileItems(this.pileOpen, moved.pile);
      this.followPile();
      this.saveSoon();
    }
    this.link.send({ t: "gear", gear: this.gear });
  }

  openPile(): void {
    this.acted();
    const arena = this.afterFight;
    if (arena) this.pileOpen = arenaPileInView(arena, this.overworld);
    else if (this.inOverworld) this.pileOpen = this.overworld.pileInView(this.me);
    else return;
    this.followPile();
    this.link.send({ t: "gear", gear: this.gear });
  }

  talk(): void {
    this.acted();
    talkTo(this);
  }

  train(): void {
    this.acted();
    const foe = trainingInView(this);
    if (foe) startTraining(this, foe);
  }

  acceptQuest(quest: string): void {
    takeQuest(this, quest);
  }

  deliver(quest: string): void {
    handOver(this, quest);
  }

  closeBag(): void {
    if (this.using) {
      this.using = null;
      this.link.send({ t: "using", at: null });
    }
    this.closeShop();
    if (this.gear.cloth.items.length === 0 && this.pileOpen === null) return;
    this.pileOpen = null;
    this.gear = { ...this.gear, cloth: emptyCloth(), pile: NO_PILE };
    this.link.send({ t: "gear", gear: this.gear });
  }

  closeShop(): void {
    if (!this.shop) return;
    this.shop = null;
    this.link.send({ t: "shop", shop: null });
  }

  statPoint(stat: ShownStat, add: boolean): void {
    if (!this.inOverworld) return;
    const byFire = nearCampfire(this.overworld.map.layout, this.overworld.playerPos(this.me), LAG_SLACK_TILES);
    const core = add ? placePoint(this.core, stat) : byFire ? takeBackPoint(this.core, stat) : null;
    if (core) {
      this.takeCore(core);
      this.saveSoon();
    } else this.link.send({ t: "core", core: this.core, vitals: this.vitals, brokeThrough: false });
  }

  takeCore(core: CoreState, brokeThrough = false): void {
    const before = this.stats;
    this.core = core;
    this.vitals = grownVitals(this.vitals, before, this.stats);
    this.link.send({ t: "core", core, vitals: this.vitals, brokeThrough });
    // In a fight the fight holds the gear; strength only drops there by dying, which drops it all anyway.
    if (this.stats.strength < before.strength && this.battle === null) this.shedUnwieldable();
  }

  /** A weapon grown too heavy for its grip leaves the hand: into the bag, or a pile at their feet. */
  private shedUnwieldable(): void {
    const { gear, spilled } = shedUnwieldable(this.gear, this.stats.strength);
    if (gear === this.gear) return;
    this.gear = gear;
    if (Object.keys(spilled).length > 0 && this.inWorld) {
      this.overworld.dropPile(this.overworld.playerPos(this.me), spilled);
    }
    this.link.send({ t: "gear", gear: this.gear });
    this.saveSoon();
  }

  // In the arena after a win the fight follows, so its HUD shows it.
  showInArena(): void {
    const battle = this.afterFight;
    battle?.room.edit(battle.seat, (world, me) => {
      takeCore(world, me, this.core);
      world.require(me, Health).hp = this.vitals.hp;
      world.require(me, Stamina).value = this.vitals.stamina;
    });
  }

  gainFaith(gained: Faith): void {
    const before = blessingsOf(this.faith);
    for (const [god, amount] of Object.entries(gained) as [God, number][]) {
      this.faith = addFaith(this.faith, god, amount);
    }
    const blessed = blessingsOf(this.faith).filter((god) => !before.includes(god));
    this.saveSoon();
    this.link.send({ t: "faith", faith: this.faith, gained, blessed });
  }

  saveSkill(page: number, skill: Skill): void {
    const known = new Set(this.knownWords);
    const writable = heldIn(this.gear.equipment, "skillbook") !== null && validateSkill(skill, known).length === 0;
    if (!this.liveBattle && writable) {
      this.skillbook = this.skillbook.map((written, i) => i === page ? skill : written);
      this.saveSoon();
    }
    this.link.send({ t: "skillbook", skillbook: this.skillbook });
  }

  /** Now, cancelling a pending `saveSoon`. */
  save(): void {
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = null;
    if (this.wasReset) return;
    this.persist({
      vitals: { ...this.vitals }, settings: this.settings, character: this.character,
      bag: this.bag, pack: this.gear.pack, quiver: this.gear.quiver, equipment: this.gear.equipment,
      knownWords: this.knownWords,
      skillbook: this.skillbook, story: this.story, pad: this.pad, core: this.core, shopsBought: this.shopsBought,
      faith: this.faith,
    });
  }

  resetSave(): void {
    this.persist({ ...newPlayer(), character: this.character, settings: this.settings });
    this.wasReset = true;
    this.link.close(CLOSE_CODES.saveReset, "save reset");
  }

  setSettings(settings: SavedSettings): void {
    this.settings = settings;
    this.lookTurns = settings.camera?.overworldTurns ?? 0;
    this.saveSoon();
  }

  /** Talking, binding, using, opening or starting a fight ends the grace of logging in or waking on a pad. */
  private acted(): void {
    if (this.walking) this.overworld.acted(this.me);
  }

  get inOverworld(): boolean { return this.battle === null && this.walking !== null; }

  get liveBattle(): Battle | null { return this.battle && !this.battle.over ? this.battle : null; }

  /** In a battle's arena: fighting, or after a win with its drops. */
  get arena(): Battle | null { return this.battle?.room.inArena(this.battle.seat) ? this.battle : null; }

  get afterFight(): Battle | null { return this.battle?.over ? this.arena : null; }

  get name(): string { return this.character?.name ?? this.account.username; }

  get inWorld(): boolean { return this.walking !== null; }

  /** Throws while they're still making a character. */
  get overworld(): Overworld { return this.walk.overworld; }

  get me(): Entity { return this.walk.me; }

  private get walk(): Walking {
    if (!this.walking) throw new Error("not in the world yet");
    return this.walking;
  }

  tick(): void {
    if (this.battle) {
      this.battle.room.tick(this.battle.seat);
      this.tickAfterFight();
      return;
    }
    if (!this.inOverworld) return;
    this.followRegion();
    this.tickStanding();
    if (++this.ticks % STATE_EVERY_TICKS === 0) {
      this.sendChunks(this.overworld.playerPos(this.me));
      const state = stateMsg(this.overworld, this.me, this.introduced, this.joinableNear());
      this.link.send({ ...state, hp: roundTo(this.vitals.hp, 2) });
    }
  }

  /** Who on this overworld a join would take in now, for the JOIN THE FIGHT prompt. */
  private joinableNear(): Set<Entity> {
    const joinable = new Set<Entity>();
    for (const s of this.others.online()) {
      if (s !== this && s.inWorld && s.overworld === this.overworld && openToJoin(s)) joinable.add(s.me);
    }
    return joinable;
  }

  private tickStanding(): void {
    this.regen();
    this.tickUse();
    progressStory(this);
    if (this.followPile()) this.link.send({ t: "gear", gear: this.gear });
  }

  private regen(): void {
    const { stats } = this, max = maxHpOf(stats), { hp } = this.vitals;
    if (hp > 0 && hp < max) this.vitals = { ...this.vitals, hp: Math.min(max, hp + hpRegenPerSec(stats) * FIXED_DT) };
  }

  private updatePace(): void {
    if (this.walking) this.overworld.playerData(this.me).pace = overworldPace(this.held, this.stats);
  }

  /** Replaced only when what shows changes, so the others are sent it only then. */
  private updateWorn(): void {
    if (!this.walking) return;
    const walk = this.overworld.playerData(this.me), worn = wornGear(this.held.equipment);
    if (!sameWorn(walk.worn, worn)) walk.worn = worn;
  }

  private tickAfterFight(): void {
    const battle = this.afterFight;
    if (!battle) return;
    if (Date.now() >= (battle.drops.closesAtMs ?? Infinity)) {
      this.leaveBattle();
      this.link.send({ t: "arenaClosed" });
      return;
    }
    this.tickStanding();
    const piles = arenaPiles(battle.drops, this.overworld);
    if (piles === battle.shownDrops) return;
    battle.shownDrops = piles;
    this.link.send({ t: "arenaDrops", piles: piles.map(({ pile, at }) => ({ id: pile, ...at })) });
  }

  private tickUse(): void {
    if (!this.using) return;
    const using = stepUse(this.using);
    this.using = using.stepsLeft > 0 ? using : null;
    if (this.using) return;
    const target = this.useTarget();
    const grid = finishUse(using, this.gear[using.at.in], target);
    if (!grid) {
      this.link.send({ t: "using", at: null });
      return;
    }
    this.gear = { ...this.gear, [using.at.in]: grid };
    this.vitals = { hp: target.hp, stamina: target.stamina };
    if (target.core !== this.core) this.takeCore(target.core, target.core.steps > this.core.steps);
    this.showInArena();
    this.save();
    this.link.send({ t: "itemUsed", item: using.item, vitals: this.vitals, gear: this.gear });
  }

  private useTarget() {
    const { stats } = this;
    return { ...this.vitals, max: maxHpOf(stats), staminaMax: staminaMaxOf(stats), core: this.core };
  }

  /** True if the open pile changed under them (others took from it, or it vanished). */
  private followPile(): boolean {
    const items = this.pileOpen === null ? null : this.overworld.pileItems(this.pileOpen);
    if (items === null) this.pileOpen = null;
    const pile = items ?? NO_PILE;
    if (pile === this.gear.pile) return false;
    this.gear = { ...this.gear, pile };
    return true;
  }

  /** Within SAVE_SOON_MS, or on disconnect, whichever is first. */
  saveSoon(): void {
    this.saveTimer ??= setTimeout(() => this.save(), SAVE_SOON_MS);
  }

  private enterWorld(): void {
    if (!this.character || this.walking) return;
    const { pad } = this, overworld = this.overworldOf();
    const me = overworld.join(
      this.character, (source, enemy, spawn) => startBattle(this, source, enemy, spawn), getRegion(pad).spawn,
      this.wakingWay,
    );
    this.walking = { overworld, me };
    this.regionId = this.region;
    this.gear = this.held;
    this.sendWorld();
  }

  /** The world's map and the chunks round them, as to a client that knows nothing yet. */
  private sendWorld(): void {
    const { overworld, me } = this;
    this.introduced.clear();
    const { tiles: _, ...map } = overworld.map.layout, at = overworld.playerPos(me);
    this.link.send({ t: "world", world: { ...map, ...placeFor(this), pads: overworld.pads }, me: at });
    this.sentChunks.clear();
    this.sendChunks(at);
  }

  /** Those it has dropped by now are forgotten, to send again. */
  private sendChunks(at: Vec2): void {
    const { map } = this.overworld, fresh: ChunkData[] = [];
    for (const rect of chunksNear(map.layout.bounds, at.x, at.z, CHUNK_SEND_TILES)) {
      const key = chunkKey(rect.x, rect.z);
      if (this.sentChunks.has(key)) continue;
      this.sentChunks.add(key);
      fresh.push(chunkData(map.layout, flowOf(map), rect));
    }
    for (const { key } of farChunks(this.sentChunks, at)) this.sentChunks.delete(key);
    if (fresh.length > 0) this.link.send({ t: "chunks", chunks: fresh });
  }

  private followRegion(): void {
    const { region } = this;
    if (region === this.regionId) return;
    this.regionId = region;
    const was = JSON.stringify(this.placed), placed = placeFor(this);
    if (JSON.stringify(this.placed) !== was) this.link.send({ t: "npcs", ...placed });
  }
}
