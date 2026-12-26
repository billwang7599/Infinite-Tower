import assert from "node:assert/strict";
import { before, describe, test } from "node:test";
import {
  addItem, bagCounts, blankSkillbook, Body, carryLimit, damageTotal, emptyBag, emptyEquipment, FIXED_DT,
  HASH_EVERY_STEPS, Health, IDLE_INPUT, ITEMS, packFor, Player, SAVE_IN_FIGHT_TIME, Skilled, strikeDamage, useSteps,
  WEAPONS, type Bag,
  type Equipment, type GearMove, type PlayerInputData, type Skill, type Word,
} from "@infinite-tower/shared";
import { ENEMY_START, ENEMY_START_YAW, initPhysics, MAX_FIGHT_TIME, PLAYER_START } from "@infinite-tower/shared/fight";
import { ENEMIES, enemyAt } from "../../../src/core/enemies/index.js";
import { fullVitals, PLAYER_STATS } from "../../../src/core/content/player.js";
import type { GameSession } from "../../../src/core/game/session.js";
import { OverworldActor } from "../../../src/core/overworld/components.js";
import type { PlayerSave } from "../../../src/core/ports.js";
import { fightArena } from "../../../src/core/world/fightPlace.js";
import { getRegion, WORLD } from "../../../src/core/world/index.js";
import { findBoar, HOLLOW, startSession, tick } from "./helpers.js";
import { armed } from "../../fixtures/fight.js";

before(() => initPhysics());

const FULL = fullVitals(PLAYER_STATS);
const REGION = getRegion(HOLLOW);
const HURT = { hp: 50, stamina: 40 };
/** Two meat and a tusk. */
/** Roomier than the base bag, for room to move. */
const CARRIED: Bag = {
  cols: 6, rows: 4,
  items: [
    { item: "boar-meat", count: 2, x: 0, y: 0, turned: false },
    { item: "boar-tusk", count: 1, x: 1, y: 0, turned: false },
  ],
};
/** Long enough for any fight here to be decided. */
const MAX_TEST_STEPS = 60 * 60;

/** A dev session already in a debug battle, hurt to HURT, carrying `bag`. */
function inBattle(bag: Bag = emptyBag(), vitals = HURT) {
  const started = startSession({ cheats: true, saved: { vitals: { ...vitals }, bag } });
  started.session.cheat({ kind: "encounter", enemy: "wild-boar" });
  return started;
}

const fightOf = (session: GameSession) => {
  const room = session.battle?.room;
  if (!room) throw new Error("not in a battle");
  return room.fight;
};

const action = (session: GameSession) => fightOf(session).world.require(fightOf(session).players[0]!, Player);

/** What the player's client would do: send `next()` for each step (numbered), while the server ticks. */
function play(session: GameSession, next: () => PlayerInputData, maxSteps = MAX_TEST_STEPS): void {
  const fight = fightOf(session);
  for (let i = 0; i < maxSteps && session.battle && !session.battle.over; i++) {
    const step = fight.steps + 1;
    session.battleInput(step, [{ step, ...next() }]);
    session.tick();
  }
}

/** A player who walks up to the boar and slashes at it, aiming at it the whole time. */
function brawler(session: GameSession): () => PlayerInputData {
  let step = 0;
  return () => {
    const fight = fightOf(session);
    const me = fight.world.require(fight.players[0]!, Body).pos;
    const it = fight.world.require(fight.enemies[0]!, Body).pos;
    const dx = it.x - me.x, dz = it.z - me.z, dist = Math.hypot(dx, dz) || 1;
    const aimX = dx / dist, aimZ = dz / dist, far = dist > 2.6;
    const attack = !far && step++ % 2 === 0 ? "light" : null;
    return { ...IDLE_INPUT, aimX, aimZ, moveX: far ? aimX : 0, moveZ: far ? aimZ : 0, attack };
  };
}

/** The boar one slash from dying, then the brawler: a win, decided by the server from the player's inputs. */
function win(session: GameSession): void {
  const fight = fightOf(session);
  const slash = damageTotal(strikeDamage(WEAPONS.sword, "light", 1, PLAYER_STATS));
  fight.world.require(fight.enemies[0]!, Health).hp = slash;
  play(session, brawler(session));
}

/** Knocked down: the next step decides the fight. */
function lose(session: GameSession): void {
  play(session, () => IDLE_INPUT, 1);
  const fight = fightOf(session);
  fight.world.require(fight.players[0]!, Health).hp = 0;
  play(session, () => IDLE_INPUT);
}

describe("starting a battle", () => {
  const FIELD = getRegion("grass-field");
  const FOE = FIELD.spawns.find((s) => s.enemy === "kobold-swordsman")!;
  const landAt = (session: GameSession, turns = 0) => fightArena(session.overworld.map.layout, session.overworld.playerPos(session.me), turns);

  test("a fight is held on the land where it began", () => {
    const { session, link } = startSession({ saved: { pad: FIELD.id } });
    const found = [...session.overworld.world.query(OverworldActor)].find(([, a]) => a.kind === FOE.enemy);
    assert.ok(found);
    session.overworld.startEncounter(session.me, found[0], FOE.enemy);
    assert.deepEqual(link.last("encounter").setup.arena, landAt(session));
  });

  test("tall grass, with no actor, is fought where it grows", () => {
    const { session, link } = startSession();
    session.overworld.startEncounter(session.me, null, "wild-boar");
    assert.deepEqual(link.last("encounter").setup.arena, landAt(session));
  });

  test("a dev fight is held there too, facing the way the player looked", () => {
    const { session, link } = startSession({ cheats: true, saved: { pad: FIELD.id } });
    session.setSettings({ ...session.settings, camera: { overworldTurns: 1.5 } });
    session.cheat({ kind: "encounter", enemy: FOE.enemy });
    assert.deepEqual(link.last("encounter").setup.arena, landAt(session, 1.5));
  });

  test("the way they looked as they walked counts, not only once the camera has come to rest", () => {
    const { session, link } = startSession({ cheats: true, saved: { pad: FIELD.id } });
    session.input(1, 1, 0, 2.25);
    session.cheat({ kind: "encounter", enemy: FOE.enemy });
    assert.deepEqual(link.last("encounter").setup.arena, landAt(session, 2.25));
  });

  test("sends encounter with the fight to build: the arena, the enemy, the player's vitals, stats and burden", () => {
    const { session, link } = startSession({ cheats: true, saved: { vitals: { ...HURT } } });
    session.cheat({ kind: "encounter", enemy: "wild-boar" });
    const msg = link.last("encounter");
    assert.equal(msg.source, null);
    assert.equal(msg.seat, 0);
    assert.deepEqual(msg.setup.arena, landAt(session));
    const seed = msg.setup.enemies[0]?.seed;
    assert.deepEqual(msg.setup.enemies, [{ def: ENEMIES["wild-boar"].def, at: ENEMY_START, yaw: ENEMY_START_YAW, seed }]);
    assert.ok(Number.isInteger(seed) && seed! >= 0 && seed! < 2 ** 32, "a seed for its random numbers");
    const playerSeed = msg.setup.players[0]?.seed;
    assert.deepEqual(msg.setup.players, [{
      at: PLAYER_START, vitals: HURT, stats: session.stats, core: session.core, burden: "light",
      gear: { bag: emptyBag(), pack: packFor(null), quiver: packFor(null), equipment: armed() }, book: blankSkillbook(),
      seed: playerSeed,
      invulnerable: false, who: { name: session.name, character: session.character! }, blessings: [],
    }]);
    assert.ok(Number.isInteger(playerSeed) && playerSeed! >= 0 && playerSeed! < 2 ** 32, "the player's seed too");
  });

  test("gives the fight the player's grids and what they wear (no sword in hand, no swinging)", () => {
    const bookOnly: Equipment = { ...armed(), rightHand: null, back: "canvas-backpack", hip: "training-quiver" };
    const pack = addItem(packFor("canvas-backpack"), "wolf-fang", 3).bag;
    const quiver = addItem(packFor("training-quiver"), "arrow", 7).bag;
    const { session, link } = startSession({
      cheats: true, saved: { equipment: bookOnly, bag: CARRIED, pack, quiver },
    });
    session.cheat({ kind: "encounter", enemy: "wild-boar" });
    const gear = { bag: CARRIED, pack, quiver, equipment: bookOnly };
    assert.deepEqual(link.last("encounter").setup.players[0]!.gear, gear);
  });

  test("says how weighed down the player comes in (the fight applies it)", () => {
    const tusk = ITEMS["boar-tusk"];
    const count = carryLimit(PLAYER_STATS) / tusk.weight + 1;
    const heavy: Bag = {
      cols: count, rows: tusk.rows,
      items: Array.from({ length: count }, (_, x) => ({ item: "boar-tusk", count: 1, x, y: 0, turned: false })),
    };
    const { session, link } = startSession({ cheats: true, saved: { bag: heavy } });
    session.cheat({ kind: "encounter", enemy: "wild-boar" });
    assert.equal(link.last("encounter").setup.players[0]!.burden, "heavy");
  });

  test("touching the overworld boar starts a battle against it", () => {
    const { session, link } = startSession();
    const { boar, pos } = findBoar(session);
    session.overworld.place(session.me, pos);
    tick(session);
    assert.equal(session.battle?.source, boar);
    assert.equal(link.last("encounter").source, boar);
  });
});

describe("the server runs the fight", () => {
  test("and decides a win from the player's inputs alone: result, nothing packed into the bag, saved", () => {
    const { session, link, saves } = inBattle(CARRIED);
    win(session);
    const result = link.last("battleResult");
    assert.equal(result.won, true);
    assert.deepEqual(result.lost, {});
    assert.deepEqual(result.gear.bag, CARRIED);
    assert.deepEqual(session.bag, CARRIED);
    assert.equal(saves.length, 1);
    assert.deepEqual(saves[0]?.bag, CARRIED);
  });

  test("a win keeps the book as it was", () => {
    const written: Skill = { segments: [{ form: "nova", elements: ["fire"], modifiers: [] }] };
    const book = [written, null, null, null];
    const { session, link } = startSession({ cheats: true, saved: { skillbook: book } });
    session.cheat({ kind: "encounter", enemy: "wild-boar" });
    win(session);
    assert.deepEqual(link.last("battleResult").skillbook, book);
  });

  test("a win keeps the HP and stamina the fight left, and the player where they were", () => {
    const { session, link } = inBattle();
    const before = session.overworld.playerPos(session.me);
    win(session);
    const last = link.last("battleSync").fight.players[0]!;
    assert.deepEqual(link.last("battleResult").vitals, { hp: last.health.hp, stamina: last.stamina.value });
    assert.equal(session.vitals.stamina, last.stamina.value);
    assert.ok(session.vitals.hp - last.health.hp < 0.1, "only what's come back on its own since");
    assert.deepEqual(session.overworld.playerPos(session.me), before);
  });

  test("checks the client's copy with a hash of the fight 4 times a second, and sends no states", () => {
    const { session, link } = inBattle();
    play(session, () => IDLE_INPUT, 60);
    assert.equal(link.all("battleHash").length, 60 / HASH_EVERY_STEPS);
    assert.equal(link.all("battleSync").length, 0);
  });

  test("nothing a client sends can end it: leaving the arena early is ignored, the fight goes on", () => {
    const { session, link } = inBattle(CARRIED);
    play(session, () => IDLE_INPUT, 30);
    session.leaveBattle();
    session.battleResync();
    session.battleInput(31, [{ step: 31, ...IDLE_INPUT, attack: "light" }]);
    play(session, () => IDLE_INPUT, 30);
    assert.equal(link.all("battleResult").length, 0);
    assert.equal(fightOf(session).outcome.state, "fighting");
    assert.deepEqual(session.bag, CARRIED);
  });

  test("a loss (the boar wins) empties the bag, refills HP, wakes the player on their pad, and saves", () => {
    const { session, link, saves } = inBattle(CARRIED, { hp: 1, stamina: 40 });
    session.overworld.place(session.me, { x: 3, z: 3 });
    play(session, () => IDLE_INPUT);
    const result = link.last("battleResult");
    assert.equal(result.won, false);
    assert.equal(link.last("battleSync").fight.players[0]!.health.hp, 0, "the boar hit them");
    assert.deepEqual(result.lost, { "boar-meat": 2, "boar-tusk": 1, sword: 1, skillbook: 1 });
    assert.deepEqual(result.gear.bag, { ...CARRIED, items: [] });
    assert.deepEqual(session.bag, result.gear.bag);
    assert.deepEqual(result.vitals, FULL);
    assert.deepEqual(result.me, getRegion(session.pad).spawn);
    assert.equal(saves.length, 1);
    assert.deepEqual(saves[0]?.bag, result.gear.bag);
  });

  test("after a death everything carried is lost, the hands and the bag alike", () => {
    const started = startSession({
      cheats: true, saved: { vitals: { hp: 1, stamina: 40 }, equipment: armed(), bag: CARRIED },
    });
    const { session, link, saves } = started;
    session.cheat({ kind: "encounter", enemy: "wild-boar" });
    session.overworld.place(session.me, { x: 3, z: 3 });
    play(session, () => IDLE_INPUT);
    const result = link.last("battleResult");
    assert.equal(result.won, false);
    assert.deepEqual(result.lost, { ...bagCounts(CARRIED), sword: 1, skillbook: 1 });
    assert.deepEqual(result.gear.equipment, emptyEquipment());
    assert.deepEqual(result.gear.bag.items, []);
    assert.deepEqual(saves.at(-1)?.equipment, emptyEquipment());
  });

  test("after a death the book's pages and the words the player knows are kept", () => {
    const written: Skill = { segments: [{ form: "nova", elements: ["fire"], modifiers: [] }] };
    const book = [written, null, written, null];
    const started = startSession({
      cheats: true, saved: { vitals: { hp: 1, stamina: 40 }, skillbook: book, knownWords: ["nova", "fire"] },
    });
    const { session, link, saves } = started;
    session.cheat({ kind: "encounter", enemy: "wild-boar" });
    session.overworld.place(session.me, { x: 3, z: 3 });
    play(session, () => IDLE_INPUT);
    assert.equal(link.last("battleResult").won, false);
    assert.deepEqual(link.last("battleResult").skillbook, book);
    assert.deepEqual(session.skillbook, book);
    assert.deepEqual(saves.at(-1)?.skillbook, book);
    assert.deepEqual(saves.at(-1)?.knownWords, ["nova", "fire"]);
  });

  test("a fight still going after MAX_FIGHT_TIME is lost: the bag empties", () => {
    const { session, link } = inBattle(CARRIED);
    play(session, () => IDLE_INPUT, 1);
    fightOf(session).outcome.stateTime = MAX_FIGHT_TIME;
    play(session, () => IDLE_INPUT, 1);
    assert.equal(link.last("battleResult").won, false);
    assert.deepEqual(session.bag.items, []);
  });

  test("a player who disconnects mid-fight has lost it: the bag empties as on a death, and that's saved", () => {
    const { session, saves } = inBattle(CARRIED);
    play(session, () => IDLE_INPUT, 30);
    const room = session.battle!.room;
    session.disconnect();
    assert.equal(room.over, true, "the fight is freed");
    const saved = saves.at(-1);
    assert.deepEqual(saved?.bag.items, []);
    assert.deepEqual(saved?.vitals, FULL);
  });

  test("disconnecting after the result changes nothing more", () => {
    const { session, saves } = inBattle(CARRIED);
    win(session);
    const bag = session.bag;
    session.disconnect();
    assert.deepEqual(saves.at(-1)?.bag, bag);
  });
});

describe("casting skills", () => {
  const NOVA: Skill = { segments: [{ form: "nova", elements: ["fire"], modifiers: [] }] };
  const CHANT = { ...IDLE_INPUT, chant: true };

  function casts(saved: Partial<PlayerSave>, chanted: boolean): boolean {
    const { session } = startSession({ cheats: true, saved });
    session.cheat({ kind: "encounter", enemy: "wild-boar" });
    play(session, () => IDLE_INPUT, 2);
    if (chanted) play(session, () => CHANT, 1);
    play(session, () => ({ ...IDLE_INPUT, chant: chanted, cast: NOVA }), 1);
    play(session, () => IDLE_INPUT, 1);
    return action(session).action === "cast";
  }

  test("a chanted skill the player knows every word of is cast", () => {
    assert.equal(casts({ knownWords: ["nova", "fire"] }, true), true);
  });

  test("one with a word they don't know isn't", () => {
    assert.equal(casts({ knownWords: ["nova"] }, true), false);
    assert.equal(casts({ knownWords: [] }, true), false);
  });

  test("a skill on none of the pages, sent without a chant, isn't cast", () => {
    assert.equal(casts({ knownWords: ["nova", "fire"] }, false), false);
  });

  test("a page's skill is cast without a chant", () => {
    assert.equal(casts({ knownWords: ["nova", "fire"], skillbook: [null, NOVA, null, null] }, false), true);
  });

  test("a chant's words reach the fight only if the player knows every one", () => {
    const words = (knownWords: Word[]) => {
      const { session } = startSession({ cheats: true, saved: { knownWords } });
      session.cheat({ kind: "encounter", enemy: "wild-boar" });
      play(session, () => IDLE_INPUT, 2);
      play(session, () => CHANT, 1);
      play(session, () => ({ ...CHANT, chantWords: ["nova", "fire"] }), 1);
      return fightOf(session).world.require(fightOf(session).players[0]!, Skilled).words;
    };
    assert.deepEqual(words(["nova", "fire"]), ["nova", "fire"]);
    assert.deepEqual(words(["nova"]), []);
  });

  test("chanting needs no skillbook in hand", () => {
    const equipment = { ...armed(), leftHand: null };
    assert.equal(casts({ knownWords: ["nova", "fire"], equipment }, true), true);
  });

  test("the encounter gives the fight the player's pages", () => {
    const book = [null, NOVA, null, null];
    const { session, link } = startSession({ cheats: true, saved: { skillbook: book } });
    session.cheat({ kind: "encounter", enemy: "wild-boar" });
    assert.deepEqual(link.last("encounter").setup.players[0]!.book, book);
  });

  function writing(knownWords: Word[]): GameSession {
    const { session } = startSession({ cheats: true, saved: { knownWords } });
    session.cheat({ kind: "encounter", enemy: "wild-boar" });
    play(session, () => IDLE_INPUT, 2);
    play(session, () => CHANT, 1);
    play(session, () => ({ ...CHANT, write: { page: 2, skill: NOVA } }), 1);
    play(session, () => CHANT, Math.round(SAVE_IN_FIGHT_TIME / FIXED_DT) + 1);
    return session;
  }

  test("a page written in the fight is the fight's at once, and saved with the result", () => {
    const session = writing(["nova", "fire"]);
    assert.deepEqual(action(session).book, [null, null, NOVA, null]);
    assert.deepEqual(session.skillbook, blankSkillbook(), "not before the result");
    win(session);
    assert.deepEqual(session.skillbook, [null, null, NOVA, null]);
  });

  test("a page with a word they don't know isn't written", () => {
    const session = writing(["nova"]);
    assert.deepEqual(action(session).book, blankSkillbook());
  });
});

describe("the bag in a fight", () => {
  const BAG = { ...IDLE_INPUT, bag: true };
  const RIGHT_HAND = { in: "slot", slot: "rightHand" } as const;
  const SWORD_AWAY: GearMove = { from: RIGHT_HAND, to: { in: "bag", x: 5, y: 0 }, turned: false };
  const SWORD_BACK: GearMove = { from: { in: "bag", x: 5, y: 0 }, to: RIGHT_HAND, turned: false };
  const moveInBag = (session: GameSession, gear: GearMove) => {
    play(session, () => BAG, 1);
    play(session, () => ({ ...BAG, gear }), 1);
    play(session, () => IDLE_INPUT, 1);
  };

  test("the server runs the player's gear moves: the sword put away can't swing", () => {
    const { session } = inBattle(CARRIED);
    play(session, () => IDLE_INPUT, 2);
    moveInBag(session, SWORD_AWAY);
    assert.equal(action(session).gear.equipment.rightHand, null);
    play(session, () => ({ ...IDLE_INPUT, attack: "light" }), 3);
    assert.notEqual(action(session).action, "attack");
    moveInBag(session, SWORD_BACK);
    play(session, () => ({ ...IDLE_INPUT, attack: "light" }), 3);
    assert.equal(action(session).action, "attack");
  });

  test("a win keeps the gear as the fight left it, and saves it", () => {
    const { session, link, saves } = inBattle(CARRIED);
    play(session, () => IDLE_INPUT, 2);
    moveInBag(session, { from: { in: "slot", slot: "leftHand" }, to: { in: "bag", x: 4, y: 0 }, turned: false });
    win(session);
    const { gear } = link.last("battleResult");
    assert.equal(gear.equipment.leftHand, null);
    assert.ok(gear.bag.items.some((s) => s.item === "skillbook" && s.x === 4 && s.y === 0));
    assert.deepEqual(saves.at(-1)?.equipment, gear.equipment);
    assert.deepEqual(saves.at(-1)?.bag, gear.bag);
  });

  test("a loss drops what the fight's bag and hands hold: a sword put away there is lost with the rest", () => {
    const { session, link } = inBattle(CARRIED);
    play(session, () => IDLE_INPUT, 2);
    moveInBag(session, SWORD_AWAY);
    lose(session);
    const result = link.last("battleResult");
    assert.deepEqual(result.lost, { "boar-meat": 2, "boar-tusk": 1, sword: 1, skillbook: 1 });
    assert.deepEqual(result.gear.equipment, emptyEquipment());
    assert.deepEqual(result.gear.bag.items, []);
  });

  test("meat eaten from it, as the fight's input: the server's fight heals at the end and keeps it in the result", () => {
    const { session, link } = inBattle(CARRIED);
    play(session, () => IDLE_INPUT, 2);
    play(session, () => BAG, 1);
    play(session, () => ({ ...BAG, use: { in: "bag", x: 0, y: 0 } }), 1);
    play(session, () => BAG, useSteps("boar-meat"));
    const fight = fightOf(session), me = fight.players[0]!;
    const healed = HURT.hp + ITEMS["boar-meat"].consumable.effects[0].healShare * FULL.hp;
    const regen = fight.world.require(me, Health).hp - healed;
    assert.ok(regen >= 0 && regen < 1, "healed, and a little came back on its own");
    win(session);
    assert.equal(link.last("battleResult").gear.bag.items.find((s) => s.item === "boar-meat")?.count, 1);
  });

  test("useItem messages do nothing mid-fight: eating there is the fight's input", () => {
    const { session, link } = inBattle(CARRIED);
    session.useItem({ in: "bag", x: 0, y: 0 });
    play(session, () => IDLE_INPUT, useSteps("boar-meat") + 2);
    const hp = fightOf(session).world.require(fightOf(session).players[0]!, Health).hp;
    assert.ok(hp < HURT.hp + 1, "nothing eaten, only what comes back on its own");
    assert.equal(link.all("using").length, 0);
  });

  test("moveItem messages are still refused mid-fight", () => {
    const { session } = inBattle(CARRIED);
    session.moveItem({ in: "slot", slot: "rightHand" }, { in: "bag", x: 5, y: 0 }, false);
    assert.equal(action(session).gear.equipment.rightHand, "sword");
    assert.equal(session.gear.equipment.rightHand, "sword");
  });
});

describe("leaving the arena", () => {
  test("after the result, the player stays in the arena (no overworld) until they leave it", () => {
    const { session, link } = inBattle();
    lose(session);
    const sent = link.sent.length;
    for (let i = 0; i < 10; i++) tick(session);
    assert.equal(link.sent.length, sent);
    session.leaveBattle();
    assert.equal(session.battle, null);
    tick(session, 3);
    assert.equal(link.all("state").length, 1, "the overworld goes on");
  });
});

describe("the overworld after a battle", () => {
  function touchBoar() {
    const started = startSession();
    const found = findBoar(started.session);
    started.session.overworld.place(started.session.me, found.pos);
    tick(started.session);
    return { ...started, ...found };
  }

  test("the overworld boar is gone once touched, won or lost", () => {
    const won = touchBoar();
    win(won.session);
    assert.equal(won.session.overworld.world.isAlive(won.boar), false);
    const lost = touchBoar(), { overworld } = lost.session;
    lose(lost.session);
    lost.session.leaveBattle();
    assert.equal(overworld.world.isAlive(lost.boar), false);
  });

  test("the world's safe time blocks a new encounter right away, and only for that long", () => {
    const { session, link } = touchBoar();
    win(session);
    session.leaveBattle();

    const safeTicks = Math.floor(WORLD.safeTime / FIXED_DT) - 1;
    for (let i = 0; i < safeTicks; i++) {
      session.overworld.place(session.me, findBoar(session).pos);
      tick(session);
    }
    assert.equal(link.all("encounter").length, 1);
    assert.equal(session.battle, null);

    for (let i = 0; i < 5 && !session.battle; i++) {
      session.overworld.place(session.me, findBoar(session).pos);
      tick(session);
    }
    assert.equal(link.all("encounter").length, 2);
  });
});

describe("the grace on entering the world", () => {
  test("logging in and standing still, nothing can start a fight, even well past 15 s", () => {
    const { session, link } = startSession({ grace: true });
    const ticks = Math.round(20 / FIXED_DT);
    for (let i = 0; i < ticks; i++) {
      session.overworld.place(session.me, findBoar(session).pos);
      tick(session);
    }
    assert.equal(link.all("encounter").length, 0);
  });

  test("a still input, chat, settings or closing the bag don't end the grace after logging in", () => {
    const { session } = startSession({ grace: true });
    tick(session);
    session.input(1, 0, 0);
    session.chat("hello");
    session.closeBag();
    for (let i = 0; i < 4; i++) tick(session);
    assert.ok(session.overworld.playerData(session.me).safeTime > WORLD.wakeTime - 1);
  });

  test("the grace after logging in ends at the first thing they do", () => {
    const { session, link } = startSession({ grace: true });
    tick(session);
    session.talk();
    for (let i = 0; i < 5 && !session.battle; i++) {
      session.overworld.place(session.me, findBoar(session).pos);
      tick(session);
    }
    assert.equal(link.all("encounter").length, 1);
  });

  test("waking on the pad after a loss gives the wake time, a win only the shorter safe time", () => {
    const lost = startSession();
    lost.session.overworld.place(lost.session.me, findBoar(lost.session).pos);
    tick(lost.session);
    lose(lost.session);
    lost.session.leaveBattle();
    assert.equal(lost.session.overworld.playerData(lost.session.me).safeTime, WORLD.wakeTime);
    assert.equal(lost.session.overworld.playerData(lost.session.me).waking, true);

    const won = startSession();
    won.session.overworld.place(won.session.me, findBoar(won.session).pos);
    tick(won.session);
    win(won.session);
    won.session.leaveBattle();
    assert.equal(won.session.overworld.playerData(won.session.me).safeTime, WORLD.safeTime);
  });
});

describe("enemies grown by where they're met", () => {
  const QUARRY = getRegion("old-quarry");

  test("a region's enemies are grown by its enemy steps; the start's by none", () => {
    assert.ok((QUARRY.enemySteps ?? 0) > 0);
    assert.equal(REGION.enemySteps, 0);
    const { session, link } = startSession({ cheats: true, saved: { pad: QUARRY.id } });
    session.cheat({ kind: "encounter", enemy: "kobold-swordsman" });
    assert.deepEqual(link.last("encounter").setup.enemies[0]?.def, enemyAt("kobold-swordsman", QUARRY.enemySteps));
  });
});
