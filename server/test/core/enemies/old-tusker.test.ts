import assert from "node:assert/strict";
import { before, describe, test } from "node:test";
import { Body, ChargeAttack, Enemy, FIXED_DT, Health, IDLE_INPUT, type EnemyState, type PlayerInputData } from "@infinite-tower/shared";
import { initPhysics } from "@infinite-tower/shared/fight";
import { ENEMIES } from "../../../src/core/enemies/index.js";
import { fightWith } from "../../fixtures/fight.js";
import { play, type Style } from "../../fixtures/styles.js";

before(() => initPhysics());

const TUSKER = ENEMIES["old-tusker"].def, BOAR = ENEMIES["wild-boar"].def;
const SEEDS = [1, 2, 3, 4, 5, 6];

/** Each state it went through, against someone who only stands there, unhurt. */
function watched(seconds: number, seed: number) {
  const fight = fightWith(TUSKER, seed), it = fight.enemies[0]!, me = fight.players[0]!;
  const seen: { state: EnemyState; danger: boolean }[] = [];
  for (let i = 0; i < seconds / FIXED_DT; i++) {
    fight.world.require(me, Health).hp = 1000;
    fight.step([IDLE_INPUT]);
    const { state } = fight.world.require(it, Enemy);
    if (seen.at(-1)?.state !== state) seen.push({ state, danger: fight.world.require(it, ChargeAttack).danger });
  }
  return seen;
}

/** The HP lost to its opening rush by someone who blocks it, or dodges aside `dodgeAt` seconds after it goes (or before). */
function openingRush(answer: "block" | { dodgeAt: number }): number {
  const fight = fightWith(TUSKER, 1), { world } = fight, it = fight.enemies[0]!, me = fight.players[0]!;
  const windup = TUSKER.attacks.charge!.danger!.windup, full = world.require(me, Health).hp;
  let dodged = false;
  for (let i = 0; i < 10 / FIXED_DT; i++) {
    const { state, stateTime } = world.require(it, Enemy), a = world.require(me, Body).pos, b = world.require(it, Body).pos;
    if (state === "chargeRecover" || state === "stunned") return full - world.require(me, Health).hp;
    const dx = b.x - a.x, dz = b.z - a.z, dist = Math.hypot(dx, dz);
    const input: PlayerInputData = { ...IDLE_INPUT, locked: 0, aimX: dx / dist, aimZ: dz / dist, block: answer === "block" };
    const gone = state === "chargeWindup" ? stateTime - windup : state === "charge" ? stateTime : -Infinity;
    if (answer !== "block" && !dodged && gone >= answer.dodgeAt) {
      dodged = true;
      Object.assign(input, { dodge: true, moveX: -dz / dist, moveZ: dx / dist });
    }
    fight.step([input]);
  }
  throw new Error("it never rushed");
}

describe("the Old Tusker", () => {
  test("opens with its rush, always the one it rears up for, then gores up close", () => {
    for (const seed of SEEDS) {
      const seen = watched(20, seed), rushes = seen.filter((s) => s.state === "chargeWindup");
      assert.equal(seen.find((s) => s.state !== "approach")?.state, "chargeWindup", `seed ${seed}`);
      assert.ok(rushes.every((s) => s.danger), `seed ${seed}: never a plain rush`);
      assert.ok(seen.filter((s) => s.state === "lunge").length >= 3, `seed ${seed}: gores`);
    }
  });

  test("a block doesn't stop the rush; a step aside does, from as it locks on till it's nearly there", () => {
    assert.ok(openingRush("block") > 0);
    for (const dodgeAt of [-0.35, -0.1, 0.1, 0.3]) assert.equal(openingRush({ dodgeAt }), 0, `dodged at ${dodgeAt} s`);
  });

  test("every wind-up is slower than the wild boar's, and every opening after is longer", () => {
    const { lunge, charge } = TUSKER.attacks, wild = BOAR.attacks;
    assert.ok(lunge!.windup > wild.lunge!.windup && lunge!.recover > wild.lunge!.recover);
    assert.ok(charge!.danger!.windup > wild.charge!.danger!.windup && charge!.danger!.missOpenTime > wild.charge!.danger!.missOpenTime);
    assert.ok(charge!.stunTime > wild.charge!.stunTime, "a wall stops it for longer");
  });

  test("it's bigger, and slower to turn", () => {
    assert.ok(TUSKER.radius > BOAR.radius && TUSKER.turnRate < BOAR.turnRate && TUSKER.walkSpeed < BOAR.walkSpeed);
  });

  test("it's beaten by anyone who answers what they see, and never by swinging without looking", () => {
    const wins = (style: Style) => SEEDS.filter((seed) => play(TUSKER, style, seed).won).length;
    assert.equal(wins("masher"), 0);
    for (const style of ["blocker", "meeter", "dodger"] as const) assert.equal(wins(style), SEEDS.length, style);
  });
});
