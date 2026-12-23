import assert from "node:assert/strict";
import { before, describe, test } from "node:test";
import {
  CHAIN, FIXED_DT, Health, HYBRID, Player, PLAYER, Stamina, toSteps, Wielder, type Burden, type PlayerInputData,
} from "@infinite-tower/shared";
import { BURST, Fight, initPhysics, type FightSnapshot } from "@infinite-tower/shared/fight";
import {
  ARENA, bodyOf, dumpState, enemy, flatDist, flatRadius, FULL_HP, FULL_STAMINA, IDLE, input, player, STATUE,
} from "../fixtures.js";

before(() => initPhysics());

const PLAYER_AT = { x: 0, y: 0.05, z: -6 };
const FOE_AT = { x: 0, y: 0.05, z: 3 };

function fightWith(over: { burden?: Burden; foeAt?: typeof FOE_AT; at?: typeof PLAYER_AT } = {}): Fight {
  const fight = new Fight({
    arena: ARENA, players: [player(over.at ?? PLAYER_AT, { burden: over.burden ?? "light" })],
    enemies: [enemy(STATUE, over.foeAt ?? FOE_AT)],
  });
  fight.step([IDLE]); // on the ground
  return fight;
}

const me = (fight: Fight) => fight.players[0]!;
const playerOf = (fight: Fight) => fight.world.require(me(fight), Player);
const swingOf = (fight: Fight) => fight.world.require(me(fight), Wielder).swing;
const speedOf = (fight: Fight) => Math.hypot(bodyOf(fight, me(fight)).vel.x, bodyOf(fight, me(fight)).vel.z);
const foeHp = (fight: Fight) => fight.world.require(fight.enemies[0]!, Health).hp;

const FORWARD: Partial<PlayerInputData> = { moveZ: 1 };
const DASH = input({ ...FORWARD, dodge: true });
const RUN = DASH;
const DASH_STEPS = toSteps(PLAYER.dodge.duration);

/** Steps `n` with `next`, returning nothing: the fight changes in place. */
function steps(fight: Fight, n: number, next: PlayerInputData | ((i: number) => PlayerInputData)): void {
  for (let i = 0; i < n; i++) fight.step([typeof next === "function" ? next(i) : next]);
}

/** Steps until the player's swing is done (or `max` steps). */
function untilSwingEnds(fight: Fight, next: PlayerInputData = IDLE, max = 200): void {
  for (let i = 0; i < max && swingOf(fight) !== null; i++) fight.step([next]);
}

describe("tap the dodge key: a dash; hold it: a run", () => {
  test("a tap dashes and stops, as before", () => {
    const fight = fightWith();
    fight.step([DASH]);
    steps(fight, DASH_STEPS + 2, input(FORWARD));
    assert.equal(playerOf(fight).action, "none");
  });

  test("held on past the dash, it runs, faster than walking, for as long as it's held", () => {
    const fight = fightWith();
    steps(fight, DASH_STEPS + 30, RUN);
    assert.equal(playerOf(fight).action, "run");
    assert.ok(speedOf(fight) > PLAYER.moveSpeed * 1.3, `${speedOf(fight)} m/s`);
    fight.step([input(FORWARD)]);
    assert.equal(playerOf(fight).action, "none");
  });

  test("letting go of the way ends the run", () => {
    const fight = fightWith();
    steps(fight, DASH_STEPS + 5, RUN);
    fight.step([input({ dodge: true })]);
    assert.equal(playerOf(fight).action, "none");
  });

  test("a run costs stamina every step and stops it refilling, and ends when it's gone", () => {
    const fight = fightWith({ at: { x: -5, y: 0.05, z: 0 }, foeAt: { x: 6, y: 0.05, z: 6 } });
    steps(fight, DASH_STEPS + 2, RUN);
    let last = fight.world.require(me(fight), Stamina).value;
    let ran = 0;
    // Round and round the arena, so the wall never stops it.
    for (let i = 0; i < 2000 && playerOf(fight).action === "run"; i++) {
      const p = bodyOf(fight, me(fight)).pos, r = Math.max(0.01, Math.hypot(p.x, p.z));
      fight.step([input({ moveX: -p.z / r, moveZ: p.x / r, dodge: true })]);
      const now = fight.world.require(me(fight), Stamina).value;
      assert.ok(now < last || now === 0, `step ${i}: ${now} after ${last}`);
      last = now;
      ran++;
    }
    assert.equal(fight.world.require(me(fight), Stamina).value, 0);
    assert.notEqual(playerOf(fight).action, "run");
    const seconds = ran * FIXED_DT, expected = (FULL_STAMINA - PLAYER.dodge.cost) / BURST.run.staminaPerSec;
    assert.ok(Math.abs(seconds - expected) < 0.2, `ran ${seconds} s, expected ${expected}`);
  });

  test("a heavy burden's run costs more; overloaded, there's neither dash nor run", () => {
    const light = fightWith(), heavy = fightWith({ burden: "heavy" }), over = fightWith({ burden: "overloaded" });
    for (const f of [light, heavy, over]) steps(f, DASH_STEPS + 20, RUN);
    const left = (f: Fight) => f.world.require(me(f), Stamina).value;
    assert.equal(playerOf(heavy).action, "run");
    assert.ok(FULL_STAMINA - left(heavy) > FULL_STAMINA - left(light));
    assert.equal(playerOf(over).action, "none");
  });

  test("running into the wall, the player stays inside the arena", () => {
    const fight = fightWith({ at: { x: 0, y: 0.05, z: 0 }, foeAt: { x: 5, y: 0.05, z: -5 } });
    steps(fight, 120, input({ moveX: -1, dodge: true }));
    const r = flatRadius(bodyOf(fight, me(fight)).pos);
    assert.ok(r <= ARENA.radius - PLAYER.radius + 0.05, `at ${r} m`);
  });
});

/** Dashes toward the foe, pressing `strike` on the dash's step `pressAt` (from 0), held, then lets the swing play. */
function dashStrike(fight: Fight, pressAt: number, over: Partial<PlayerInputData> = {}) {
  fight.step([input({ ...FORWARD, ...over, dodge: true })]);
  let startedAt: number | null = null, liveAt = 0, iframesUntil = toSteps(PLAYER.dodge.iframeEnd);
  for (let i = 1; i < 60; i++) {
    const pressed = i >= pressAt;
    fight.step([input({ ...FORWARD, ...over, attack: pressed ? (over.attack ?? "light") : null })]);
    const swing = swingOf(fight);
    if (swing && startedAt === null) {
      startedAt = i;
      liveAt = i + swing.liveAt;
    }
  }
  return { startedAt, liveAt, iframesUntil };
}

describe("a dash strike", () => {
  test("pressed in the dash's i-frames, it starts as they end, and its blade goes live well after", () => {
    const fight = fightWith();
    const { startedAt, liveAt, iframesUntil } = dashStrike(fight, 2);
    assert.ok(startedAt !== null);
    assert.ok(startedAt! >= iframesUntil, `starts at ${startedAt}, i-frames until ${iframesUntil}`);
    assert.ok(startedAt! < DASH_STEPS, "before the dash's end");
    assert.ok((liveAt - iframesUntil) * FIXED_DT >= 0.1, "i-frames end at least 0.1 s before the blade is live");
  });

  test("keeps the wind-up's floor and a standing strike's wind-up", () => {
    const standing = fightWith();
    standing.step([input({ attack: "light" })]);
    const dashed = fightWith();
    dashed.step([DASH]);
    for (let i = 0; i < 30 && swingOf(dashed) === null; i++) dashed.step([input({ ...FORWARD, attack: "light" })]);
    const a = swingOf(standing)!, b = swingOf(dashed)!;
    assert.equal(b.liveAt, a.liveAt);
    assert.ok(b.liveAt * FIXED_DT >= CHAIN.minWindupTime);
    assert.equal(b.burst?.kind, "dash");
  });

  test("crosses a gap a standing swing can't, lands, and stops short of the foe's body", () => {
    const standing = fightWith();
    standing.step([input({ attack: "light" })]);
    untilSwingEnds(standing);
    assert.equal(foeHp(standing), STATUE.maxHp, "out of a standing swing's reach");

    const fight = fightWith();
    const from = bodyOf(fight, me(fight)).pos.z;
    dashStrike(fight, 2);
    untilSwingEnds(fight);
    assert.ok(foeHp(fight) < STATUE.maxHp, "the dash strike lands");
    const gap = flatDist(bodyOf(fight, me(fight)).pos, FOE_AT);
    assert.ok(gap >= PLAYER.radius + STATUE.radius, `${gap} m apart: never inside the foe`);
    assert.ok(bodyOf(fight, me(fight)).pos.z - from > 4, "crossed a real gap");
  });

  test("dashing across the aim, it slides on past rather than turning to lunge", () => {
    const fight = fightWith({ foeAt: { x: 0, y: 0.05, z: 0 } , at: { x: -3, y: 0.05, z: -2 } });
    const x0 = bodyOf(fight, me(fight)).pos.x;
    dashStrike(fight, 6, { moveX: 1, moveZ: 0 });
    const swing = swingOf(fight);
    const p = bodyOf(fight, me(fight)).pos;
    assert.ok(p.x - x0 > 3, `slid ${p.x - x0} m sideways`);
    assert.ok(Math.abs(p.z + 2) < 1, `kept its line: z ${p.z}`);
    void swing;
  });

  test("a lunge turns toward the lock through its wind-up, but no faster than a live blade", () => {
    const fight = fightWith();
    fight.step([DASH]);
    for (let i = 0; i < 30 && swingOf(fight) === null; i++) fight.step([input({ ...FORWARD, attack: "light" })]);
    const n = 10;
    steps(fight, n, input({ ...FORWARD, aimX: 1, aimZ: 0 }));
    const burst = swingOf(fight)!.burst!, turned = Math.atan2(burst.x, burst.z);
    assert.ok(turned > 0.1, `turned ${turned} rad`);
    assert.ok(turned <= HYBRID.swinging.liveTurnRadPerSec * n * FIXED_DT + 1e-9, `turned ${turned} rad`);
  });

  test("an attack pressed in the dash still costs a light's stamina", () => {
    const a = fightWith(), b = fightWith();
    a.step([input({ attack: "light" })]);
    const standingCost = FULL_STAMINA - a.world.require(me(a), Stamina).value;
    dashStrike(b, 2);
    const cost = FULL_STAMINA - PLAYER.dodge.cost - b.world.require(me(b), Stamina).value;
    assert.ok(Math.abs(cost - standingCost) < 1, `${cost} vs ${standingCost}`);
  });
});

/** Runs at the foe from `at`, pressing `strike` once the run's speed is up, and lets the swing play out. */
function runningStrike(fight: Fight, strike: "light" | "heavy" | "stab" = "light") {
  steps(fight, DASH_STEPS + 6, RUN);
  assert.equal(playerOf(fight).action, "run");
  fight.step([input({ ...FORWARD, dodge: true, attack: strike })]);
  const swing = swingOf(fight)!;
  untilSwingEnds(fight, input(FORWARD));
  return swing;
}

describe("a running strike", () => {
  test("is a slower, bigger blow: a longer wind-up (0.7 s at least), more damage", () => {
    const standing = fightWith({ foeAt: { x: 0, y: 0.05, z: -4.5 } });
    standing.step([input({ attack: "light" })]);
    const still = swingOf(standing)!;
    untilSwingEnds(standing);

    const fight = fightWith({ at: { x: 0, y: 0.05, z: -7 }, foeAt: { x: 0, y: 0.05, z: 3 } });
    const swing = runningStrike(fight);
    assert.equal(swing.burst?.kind, "run");
    assert.ok(swing.liveAt * FIXED_DT >= 0.68, `${swing.liveAt * FIXED_DT} s`);
    assert.ok(swing.liveAt > still.liveAt);
    const dealt = STATUE.maxHp - foeHp(fight), standingDealt = STATUE.maxHp - foeHp(standing);
    assert.ok(dealt > standingDealt * 1.2, `${dealt} vs ${standingDealt}`);
  });

  test("never ends up inside the foe, nor in the wall", () => {
    const fight = fightWith({ at: { x: 0, y: 0.05, z: -7 }, foeAt: { x: 0, y: 0.05, z: 0 } });
    runningStrike(fight, "heavy");
    assert.ok(flatDist(bodyOf(fight, me(fight)).pos, { x: 0, y: 0, z: 0 }) >= PLAYER.radius + STATUE.radius);
    const wall = fightWith({ at: { x: 0, y: 0.05, z: 2 }, foeAt: { x: 5, y: 0.05, z: -5 } });
    runningStrike(wall, "stab");
    assert.ok(flatRadius(bodyOf(wall, me(wall)).pos) <= ARENA.radius - PLAYER.radius + 0.05);
  });

  test("light, heavy and stab all carry the run into a burst blow", () => {
    for (const strike of ["light", "heavy", "stab"] as const) {
      const fight = fightWith({ at: { x: 0, y: 0.05, z: -7 }, foeAt: { x: 0, y: 0.05, z: 3 } });
      const swing = runningStrike(fight, strike);
      assert.equal(swing.burst?.kind, "run", strike);
      assert.ok(foeHp(fight) < STATUE.maxHp, `${strike} lands`);
    }
  });
});

describe("the same on client and server", () => {
  const wire = (snap: FightSnapshot): FightSnapshot => JSON.parse(JSON.stringify(snap));
  const script = (i: number): PlayerInputData =>
    i < 25 ? RUN : i === 25 ? input({ ...FORWARD, dodge: true, attack: "heavy", way: "lr" })
      : i < 70 ? input(FORWARD) : i < 72 ? DASH : input({ ...FORWARD, attack: "light" });

  test("a fight saved mid-burst and loaded elsewhere plays on step for step", () => {
    for (const at of [10, 26, 40, 74]) {
      const original = fightWith();
      let i = 0;
      while (i < at) original.step([script(i++)]);
      const copy = fightWith();
      copy.load(wire(original.save()));
      assert.equal(dumpState(copy), dumpState(original), `loaded at ${at}`);
      for (; i < 110; i++) {
        original.step([script(i)]);
        copy.step([script(i)]);
        assert.equal(copy.hash(), original.hash(), `step ${i}, loaded at ${at}`);
      }
    }
    assert.ok(FULL_HP > 0);
  });
});
