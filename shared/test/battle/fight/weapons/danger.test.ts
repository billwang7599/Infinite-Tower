import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  damageTotal, emptyBag, parryWay, FIXED_DT, Health, packFor, Player, strikeDamage, toSteps, WEAPONS, Wielder,
  type PlayerInputData, type SwingData,
} from "@infinite-tower/shared";
import { CHARGED_HEAVY, DANGER_LIVE_TIME, Fight, initPhysics, type FightEvent } from "@infinite-tower/shared/fight";
import { ARENA, armed, FULL_HP, input, player, STATS } from "../fixtures.js";

await initPhysics();

const pvp = () => new Fight({
  arena: ARENA, duel: true, enemies: [],
  players: [
    player({ x: 0, y: 0.05, z: 0 }),
    player({ x: 0, y: 0.05, z: 1.6 }, {
      gear: { bag: emptyBag(), pack: packFor(null), quiver: packFor(null), equipment: armed() },
    }),
  ],
});
const FACING_1 = { aimX: 0, aimZ: -1, locked: 0 };
type Script = (s: number) => Partial<PlayerInputData>;

function play(fight: Fight, steps: number, a: Script = () => ({}), b: Script = () => ({})): FightEvent[] {
  const events: FightEvent[] = [];
  for (let i = 0; i < steps; i++) {
    const s = fight.steps + 1;
    fight.step([input({ locked: 1, ...a(s) }), input({ ...FACING_1, ...b(s) })]);
    events.push(...fight.events);
  }
  return events;
}
const swingOf = (fight: Fight, i = 0): SwingData | null => fight.world.require(fight.players[i]!, Wielder).swing;
const hp = (fight: Fight, i: number) => fight.world.require(fight.players[i]!, Health).hp;
const PRESS = 5;
/** A heavy pressed at PRESS, its key held until `until` (exclusive). */
const heavy = (until: number): Script => (s) => ({ way: "tb", attack: s === PRESS ? "heavy" : null,
  heavyHeld: s >= PRESS && s < until });
const HEAVY = damageTotal(strikeDamage(WEAPONS.sword, "heavy", 1, STATS));
const CHARGE_STEPS = toSteps(CHARGED_HEAVY.chargeTime), HOLD_STEPS = toSteps(CHARGED_HEAVY.holdTime);

function hitStep(fight: Fight, a: Script, b: Script = () => ({}), max = 400): { at: number; events: FightEvent[] } {
  const all: FightEvent[] = [];
  for (let i = 0; i < max; i++) {
    const events = play(fight, 1, a, b);
    all.push(...events);
    if (events.some((e) => e.type === "hit" || e.type === "block" || e.type === "parry")) {
      return { at: fight.steps, events: all };
    }
  }
  return { at: -1, events: all };
}

describe("the charged heavy", () => {
  test("let go before its draw ends, it's the normal heavy", () => {
    const quick = pvp(), { at } = hitStep(quick, heavy(PRESS + 1));
    assert.ok(at > 0);
    assert.equal(FULL_HP - hp(quick, 1), HEAVY);
  });

  test("held past its draw, it charges: it lands later, harder, and is a danger blow", () => {
    const plain = hitStep(pvp(), heavy(PRESS + 1)).at;
    const fight = pvp(), { at } = hitStep(fight, heavy(PRESS + 1000));
    assert.ok(at >= plain + CHARGE_STEPS, `${at} vs ${plain}`);
    assert.ok(Math.abs(FULL_HP - hp(fight, 1) - HEAVY * CHARGED_HEAVY.damageFactor) < 1e-6);
  });

  test("let go mid-charge, it goes on at once as a normal heavy", () => {
    const fight = pvp(), driveAt = (() => { play(fight, PRESS, heavy(PRESS + 1)); return swingOf(fight)!.driveAt; })();
    const letGo = PRESS + driveAt + Math.floor(CHARGE_STEPS / 2);
    hitStep(fight, heavy(letGo));
    assert.equal(FULL_HP - hp(fight, 1), HEAVY);
  });

  test("held on and on, it goes off by itself after its longest hold", () => {
    const fight = pvp();
    play(fight, PRESS, heavy(10_000));
    const s = swingOf(fight)!;
    play(fight, s.driveAt + CHARGE_STEPS + HOLD_STEPS + 2, heavy(10_000));
    const after = swingOf(fight);
    assert.ok(after === null || after.step > after.driveAt, "it has gone on");
  });

  /** When a heavy pressed at PRESS (and held until `until`) goes live. */
  function liveStep(until: number): number {
    const probe = pvp();
    play(probe, PRESS, heavy(until));
    while (!(swingOf(probe) && swingOf(probe)!.step > swingOf(probe)!.liveAt)) play(probe, 1, heavy(until));
    return probe.steps - 1;
  }
  const parryAt = (liveAt: number, lead: number): Script =>
    (s) => ({ way: parryWay("tb"), attack: s === liveAt - lead ? "light" : null });
  /** How long before a normal heavy goes live a light pressed parries it. */
  function parryLead(): number {
    const liveAt = liveStep(PRESS + 1);
    for (let lead = 10; lead < 60; lead++) {
      if (hitStep(pvp(), heavy(PRESS + 1), parryAt(liveAt, lead)).events.some((e) => e.type === "parry" && !e.clash)) {
        return lead;
      }
    }
    return -1;
  }
  const defences = (liveAt: number, lead: number): [string, Script][] => [
    ["held block", (s) => ({ block: s > 2 })],
    ["perfect block", (s) => ({ block: s >= liveAt - 6 })],
    ["parry", parryAt(liveAt, lead)],
  ];

  test("a block, a perfect block and a parry each stop a normal heavy (a control)", () => {
    const liveAt = liveStep(PRESS + 1), lead = parryLead();
    assert.ok(lead > 0, "some light parries it");
    for (const [what, b] of defences(liveAt, lead)) {
      const { events } = hitStep(pvp(), heavy(PRESS + 1), b);
      assert.ok(events.some((e) => e.type === "block" || e.type === "parry"), what);
      assert.ok(!events.some((e) => e.type === "hit" && e.by === pvp().players[0]), what);
    }
  });

  test("none of them stops a charged one: it hits", () => {
    const liveAt = liveStep(10_000), lead = parryLead();
    for (const [what, b] of defences(liveAt, lead)) {
      const fight = pvp(), { events } = hitStep(fight, heavy(10_000), b);
      assert.ok(events.some((e) => e.type === "hit" && e.by === fight.players[0]), what);
      assert.ok(!events.some((e) => e.type === "block" || e.type === "parry"), what);
    }
  });

  test("once charged it can't be feinted; before, it can", () => {
    const fight = pvp();
    play(fight, PRESS, heavy(10_000));
    const driveAt = swingOf(fight)!.driveAt;
    play(fight, driveAt + CHARGE_STEPS, heavy(10_000));
    assert.ok(swingOf(fight)!.danger);
    const blockAt = fight.steps + 1;
    play(fight, 2, (s) => ({ ...heavy(10_000)(s), block: s >= blockAt }));
    assert.ok(swingOf(fight)?.danger, "still swinging");

    const early = pvp();
    play(early, PRESS + driveAt + 2, heavy(10_000));
    const press = early.steps + 1;
    const events = play(early, 2, (s) => ({ ...heavy(10_000)(s), block: s >= press }));
    assert.ok(events.some((e) => e.type === "feint"));
  });

  test("its blade is live no longer than a dodge's i-frames", () => {
    const fight = pvp();
    play(fight, PRESS, heavy(10_000));
    while (!swingOf(fight)!.danger) play(fight, 1, heavy(10_000));
    const s = swingOf(fight)!;
    assert.ok((s.liveUntil - s.liveAt) * FIXED_DT <= DANGER_LIVE_TIME + 1e-9);
  });

  test("a miss leaves its wielder open long enough for a reaction and a whole heavy", () => {
    const fight = new Fight({ arena: ARENA, duel: true, enemies: [], players: [
      player({ x: 0, y: 0.05, z: 0 }), player({ x: 0, y: 0.05, z: 6 })] });
    play(fight, PRESS, heavy(10_000));
    while (!swingOf(fight)!.danger || swingOf(fight)!.step < swingOf(fight)!.liveUntil) play(fight, 1, heavy(10_000));
    const missedAt = fight.steps;
    while (swingOf(fight) !== null) play(fight, 1, () => ({}));
    const open = (fight.steps - missedAt) * FIXED_DT;
    const swordHeavy = pvp();
    play(swordHeavy, PRESS, heavy(PRESS + 1));
    const reply = 0.25 + swingOf(swordHeavy)!.liveAt * FIXED_DT;
    assert.ok(open >= reply, `open ${open.toFixed(2)} s, a heavy in reply needs ${reply.toFixed(2)} s`);
    assert.equal(fight.world.require(fight.players[0]!, Player).action, "none");
  });

  test("a dodge's i-frames let it through", () => {
    const probe = pvp();
    play(probe, PRESS, heavy(10_000));
    while (!(swingOf(probe)?.danger && swingOf(probe)!.step > swingOf(probe)!.liveAt)) play(probe, 1, heavy(10_000));
    const live = probe.steps;
    const fight = pvp();
    const events = play(fight, live + 40, heavy(10_000), (s) => ({ dodge: s === live - 3, moveX: 1 }));
    assert.ok(!events.some((e) => e.type === "hit"));
  });
});
