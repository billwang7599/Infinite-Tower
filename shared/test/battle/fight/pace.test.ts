import assert from "node:assert/strict";
import { before, describe, test } from "node:test";
import {
  appliedStrength, CHAIN, FIXED_DT, Stamina, strikeCost, toSteps, wayStepsAfter, WEAPONS, Wielder, windupTime,
  type PaceName,
} from "@infinite-tower/shared";
import { Fight, initPhysics, joinStart, type FightSetup } from "@infinite-tower/shared/fight";
import {
  ARENA, armed, BOAR, enemy, IDLE, input, LURKER, player, STATS, swings, SWORDSMAN, SWORDSMAN_STRENGTH, WOLF,
} from "./fixtures.js";

before(() => initPhysics());

const MY_STRENGTH = appliedStrength(armed(), STATS.strength);

const setup = (pace?: PaceName, foe = SWORDSMAN): FightSetup => ({
  arena: ARENA, players: [player({ x: 0, y: 0.05, z: -6 })], enemies: [enemy(foe, { x: 0, y: 0.05, z: 6 })],
  ...(pace ? { pace } : {}),
});

/** Presses a light swing at step 1 and returns the swing it started, with the stamina it took. */
function mySwing(fight: Fight) {
  const me = fight.players[0]!, before = fight.world.require(me, Stamina).value;
  fight.step([input({ attack: "light", way: "lr" })]);
  return { swing: fight.world.require(me, Wielder).swing!, cost: before - fight.world.require(me, Stamina).value };
}

/** A Kobold close in front, swinging chains of 3 lights; its swings' wind-ups (liveAt), in order. */
function koboldWindups(pace: PaceName | undefined, seconds = 4): { liveAt: number; first: boolean }[] {
  const foe = { ...SWORDSMAN, maxHp: 10_000, attacks: { weapon: swings({ minChain: 3, maxChain: 3, cooldown: 1 }) } };
  const fight = new Fight({
    arena: ARENA, players: [player({ x: 0, y: 0.05, z: 0 }, { invulnerable: true })],
    enemies: [enemy(foe, { x: 0, y: 0.05, z: 1.6 })], ...(pace ? { pace } : {}),
  });
  const it = fight.enemies[0]!, out: { liveAt: number; first: boolean }[] = [];
  let swings_ = 0;
  for (let i = 0; i < seconds / FIXED_DT; i++) {
    fight.step([IDLE]);
    const swing = fight.world.require(it, Wielder).swing;
    if (swing?.step === 1) out.push({ liveAt: swing.liveAt, first: swings_++ % 3 === 0 });
  }
  return out;
}

describe("a fight's sword pace", () => {
  test("is brisk, the game's pace, unless its setup says otherwise", () => {
    assert.equal(new Fight(setup()).pace, "brisk");
    assert.equal(new Fight(setup("snappy")).pace, "snappy");
  });

  test("times a player's swing and charges its stamina by the fight's pace", () => {
    for (const pace of ["classic", "brisk", "front-loaded", "snappy"] as const) {
      const { swing, cost } = mySwing(new Fight(setup(pace)));
      const want = wayStepsAfter(WEAPONS.sword, "light", windupTime(WEAPONS.sword, "light", "opening", pace),
        MY_STRENGTH, pace);
      assert.deepEqual(
        { liveAt: swing.liveAt, liveUntil: swing.liveUntil, endAt: swing.endAt },
        { liveAt: want.liveAt, liveUntil: want.liveUntil, endAt: want.endAt }, pace);
      assert.ok(Math.abs(cost - strikeCost(WEAPONS.sword, "light", MY_STRENGTH, pace)) < 1e-9, pace);
    }
  });

  test("two fights at once keep their own paces", () => {
    const slow = new Fight(setup("classic")), fast = new Fight(setup("snappy"));
    const a = mySwing(slow), b = mySwing(fast);
    assert.ok(b.swing.liveAt < a.swing.liveAt, `${b.swing.liveAt} < ${a.swing.liveAt}`);
    assert.equal(mySwing(new Fight(setup("classic"))).swing.liveAt, a.swing.liveAt);
  });

  test("a joiner swings at the fight's pace", () => {
    const fight = new Fight({ ...setup("brisk"), enemies: [enemy(BOAR, { x: 0, y: 0.05, z: 6 })] });
    fight.step([IDLE]);
    const joiner = fight.join(player(joinStart(fight.arena, 1)));
    fight.step([IDLE, input({ attack: "light", way: "lr" })]);
    const swing = fight.world.require(joiner, Wielder).swing!;
    const want = wayStepsAfter(WEAPONS.sword, "light", windupTime(WEAPONS.sword, "light", "opening", "brisk"),
      MY_STRENGTH, "brisk");
    assert.equal(swing.liveAt, want.liveAt);
  });

  test("a fight saved and loaded into one built from the same setup agrees, pace and all", () => {
    const fight = new Fight(setup("snappy"));
    mySwing(fight);
    for (let i = 0; i < 20; i++) fight.step([IDLE]);
    const copy = new Fight(setup("snappy"));
    copy.load(JSON.parse(JSON.stringify(fight.save())));
    assert.equal(copy.hash(), fight.hash());
    for (let i = 0; i < 40; i++) {
      fight.step([input({ attack: i === 5 ? "heavy" : null, way: "tb" })]);
      copy.step([input({ attack: i === 5 ? "heavy" : null, way: "tb" })]);
    }
    assert.equal(copy.hash(), fight.hash());
  });
});

describe("an enemy swordsman's pace", () => {
  test("classic: exactly the old opener and chain", () => {
    const swings_ = koboldWindups("classic");
    assert.ok(swings_.length >= 3);
    const opener = wayStepsAfter(WEAPONS.sword, "light", windupTime(WEAPONS.sword, "light", "opening", "classic"),
      SWORDSMAN_STRENGTH, "classic");
    assert.equal(swings_[0]!.liveAt, opener.liveAt);
  });

  test("brisk: no extra floor, its opener is its light's wind-up × 0.8 after strength", () => {
    const want = wayStepsAfter(WEAPONS.sword, "light", windupTime(WEAPONS.sword, "light", "opening", "brisk"),
      SWORDSMAN_STRENGTH, "brisk");
    assert.equal(koboldWindups("brisk")[0]!.liveAt, want.liveAt);
    assert.equal(koboldWindups(undefined)[0]!.liveAt, want.liveAt, "the default is brisk");
    assert.ok(want.liveAt >= toSteps(CHAIN.minWindupTime), "and still over the hard floor");
  });

  for (const pace of ["front-loaded", "snappy"] as const) {
    test(`${pace}: every opener is held to 500 ms, chained swings still go down to the 400 ms floor`, () => {
      const swings_ = koboldWindups(pace, 8);
      const openers = swings_.filter((s) => s.first), chained = swings_.filter((s) => !s.first);
      assert.ok(openers.length >= 2 && chained.length >= 2);
      for (const s of openers) assert.ok(s.liveAt >= toSteps(0.5), `opener ${s.liveAt}`);
      for (const s of chained) assert.ok(s.liveAt >= toSteps(CHAIN.minWindupTime), `chained ${s.liveAt}`);
      assert.ok(chained.some((s) => s.liveAt < toSteps(0.5)), "some chained swing is quicker than an opener");
    });
  }
});

describe("beasts keep their own timings", () => {
  for (const [name, def] of [["boar", BOAR], ["wolf", WOLF], ["lurker", LURKER]] as const) {
    test(`a ${name} fights the same at every pace`, () => {
      const run = (pace: PaceName) => {
        const fight = new Fight({
          arena: ARENA, players: [player({ x: 0, y: 0.05, z: -2 })],
          enemies: [enemy(def, { x: 0, y: 0.05, z: 2 })], pace,
        });
        for (let i = 0; i < 4 / FIXED_DT; i++) fight.step([IDLE]);
        return fight.hash();
      };
      const want = run("classic");
      for (const pace of ["brisk", "front-loaded", "snappy"] as const) assert.equal(run(pace), want, pace);
    });
  }
});
