import assert from "node:assert/strict";
import { before, describe, test } from "node:test";
import {
  Body, emptyEquipment, Enemy, FIXED_DT, IDLE_INPUT, WeaponAttack, Wielder, type EnemyDef, type PlayerInputData,
  type Way,
} from "@infinite-tower/shared";
import { ENEMY_START, ENEMY_START_YAW, Fight, initPhysics } from "@infinite-tower/shared/fight";
import { ENEMIES } from "../../../src/core/enemies/index.js";
import { setupWith } from "../../fixtures/fight.js";

before(() => initPhysics());

const KOBOLD = ENEMIES["kobold-swordsman"].def;
const SEEDS = Array.from({ length: 20 }, (_, i) => i + 1);
const MIX: Way[] = ["lr", "tb", "rl", "bt"];

/** A new player with the shortsword alone, so in both hands, as most start. */
function fightWith(def: EnemyDef, seed: number): Fight {
  const setup = setupWith(def), me = setup.players[0]!;
  return new Fight({
    ...setup, players: [{ ...me, gear: { ...me.gear, equipment: { ...emptyEquipment(), rightHand: "sword" } } }],
    enemies: [{ def, at: ENEMY_START, yaw: ENEMY_START_YAW, seed }],
  });
}

/** Steps toward it, aimed at it; `near`: within a sword's reach. */
function closeIn(fight: Fight): { input: PlayerInputData; near: boolean } {
  const at = fight.world.require(fight.players[0]!, Body).pos, it = fight.world.require(fight.enemies[0]!, Body).pos;
  const dx = it.x - at.x, dz = it.z - at.z, d = Math.hypot(dx, dz) || 1;
  const input: PlayerInputData = { ...IDLE_INPUT, locked: 0, aimX: dx / d, aimZ: dz / d };
  if (d > 1.7) Object.assign(input, { moveX: dx / d, moveZ: dz / d });
  return { input, near: d < 2.2 };
}

/** Light after light, as fast as the keys go, whatever it does. */
function spammer(fight: Fight): PlayerInputData {
  const { input, near } = closeIn(fight), n = fight.steps;
  if (near) Object.assign(input, { attack: n % 2 === 0 ? "light" : null, way: n % 4 < 2 ? "lr" : "rl" });
  return input;
}

/** As fast as the keys go too, but every swing changes its line (side to side, then up and down) or its kind. */
function varier(change: "line" | "kind"): (fight: Fight) => PlayerInputData {
  let last: { attack: string; way: Way } = { attack: "heavy", way: "tb" };
  return (fight) => {
    const { input, near } = closeIn(fight), mine = fight.world.require(fight.players[0]!, Wielder).swing;
    if (mine) last = mine;
    const side = last.way === "lr" || last.way === "rl";
    // The way is held every step, so a press buffered behind a blocked swing starts the way it was meant.
    if (near) {
      Object.assign(input, change === "line"
        ? { attack: "light", way: side ? "tb" : "lr" }
        : { attack: last.attack === "light" ? "heavy" : "light", way: "lr" });
      if (fight.steps % 2 !== 0) input.attack = null;
    }
    return input;
  };
}

/** Guards its blade as it comes, punishes an opening with at most two mixed swings, never a long string. */
function reader(): (fight: Fight) => PlayerInputData {
  let string = 0, idle = 0, next = 0;
  return (fight) => {
    const { input, near } = closeIn(fight), w = fight.world, e = fight.enemies[0]!;
    const kobold = w.require(e, Enemy), its = w.require(e, Wielder).swing, mine = w.require(fight.players[0]!, Wielder).swing;
    idle = mine ? 0 : idle + 1;
    if (idle > 30) string = 0;
    const coming = its !== null && (kobold.state === "weaponWindup" || kobold.state === "weapon") && its.step < its.liveUntil;
    const opening = ["staggered", "stunned", "weaponRecover"].includes(kobold.state)
      || (kobold.state === "approach" && kobold.stateTime < 0.2);
    if (coming) input.block = its!.liveAt - its!.step <= 8 || its!.step >= its!.liveAt;
    else if (near && !mine && opening && string < 2) {
      Object.assign(input, { attack: "light", way: MIX[next++ % 4] });
      string++;
    }
    return input;
  };
}

/** Two lights, then a rest in reach, over and over. */
function pauser(fight: Fight): PlayerInputData {
  const { input, near } = closeIn(fight), mine = fight.world.require(fight.players[0]!, Wielder).swing;
  const n = fight.steps % 150;
  if (near && !mine && (n < 2 || (n >= 40 && n < 42))) Object.assign(input, { attack: "light", way: MIX[n % 4] });
  return input;
}

function play(def: EnemyDef, seed: number, next: (fight: Fight) => PlayerInputData, seconds = 90) {
  const fight = fightWith(def, seed), e = fight.enemies[0]!, me = fight.players[0]!, w = fight.world;
  const attack = w.require(e, WeaponAttack);
  const seen = { read: false, readBlocks: 0, counterIntoSwing: false };
  while (fight.outcome.state === "fighting" && fight.steps < seconds / FIXED_DT) {
    const reading = attack.reading, readAt = attack.readAt, seenNow = attack.seen;
    const waiting = reading && attack.riposte && w.require(me, Wielder).swing !== null;
    const before = w.require(e, Enemy).state;
    fight.step([next(fight)]);
    seen.read ||= attack.reading;
    if (waiting && before === "approach" && w.require(e, Enemy).state === "weaponWindup") seen.counterIntoSwing = true;
    for (const ev of fight.events) {
      if (ev.type === "block" && ev.perfect && ev.target === e && reading && seenNow > readAt) seen.readBlocks++;
    }
  }
  return { won: fight.outcome.state === "won", ...seen };
}

const wins = (def: EnemyDef, next: () => (fight: Fight) => PlayerInputData) =>
  SEEDS.filter((seed) => play(def, seed, next()).won).length;

describe("the Kobold Swordsman reads a string of swings", () => {
  test("it reads most spammers' strings, then perfect-blocks the swings that follow", () => {
    const runs = SEEDS.map((seed) => play(KOBOLD, seed, spammer));
    assert.ok(runs.filter((r) => r.read).length >= SEEDS.length * 0.6, "it reads most strings");
    assert.ok(KOBOLD.attacks.weapon!.read!.chance < 1, "not every time");
    assert.ok(runs.reduce((n, r) => n + r.readBlocks, 0) >= SEEDS.length, "and blocks what follows");
  });

  test("its counter waits for a gap in the string: it never starts into a swing under way", () => {
    for (const seed of SEEDS) assert.ok(!play(KOBOLD, seed, spammer).counterIntoSwing, `seed ${seed}`);
  });

  test("light spam loses more than it wins; a player who guards and punishes openings wins far more", () => {
    const spam = wins(KOBOLD, () => spammer), reads = wins(KOBOLD, reader);
    assert.ok(spam < SEEDS.length / 2, `spam won ${spam} of ${SEEDS.length}`);
    assert.ok(reads >= SEEDS.length * 0.8, `the reader won ${reads} of ${SEEDS.length}`);
  });

  test("without the read, the same spam wins far more often (what it fixes)", () => {
    const { read: _read, ...weapon } = KOBOLD.attacks.weapon!;
    const blind = { ...KOBOLD, attacks: { ...KOBOLD.attacks, weapon } };
    const without = wins(blind, () => spammer), withIt = wins(KOBOLD, () => spammer);
    assert.ok(without >= withIt + SEEDS.length * 0.25, `${without} without the read, ${withIt} with it`);
  });

  test("it never reads a player who rests between short strings", () => {
    for (const seed of SEEDS.slice(0, 8)) assert.ok(!play(KOBOLD, seed, pauser, 30).read, `seed ${seed}`);
  });

  test("a string is spam only while it repeats: one that changes its line or its kind every swing is never read", () => {
    for (const change of ["line", "kind"] as const) {
      for (const seed of SEEDS.slice(0, 8)) assert.ok(!play(KOBOLD, seed, varier(change), 30).read, `${change}, seed ${seed}`);
    }
  });

  test("only the Swordsman reads: the Shieldbearer and the Kobold Greatsword don't", () => {
    assert.ok(KOBOLD.attacks.weapon!.read);
    for (const id of ["kobold-shieldbearer", "kobold-greatsword"] as const) {
      assert.equal(ENEMIES[id].def.attacks.weapon!.read, undefined, id);
    }
  });
});
