/** Danger moves and the rally together: a danger blow stays out of every parry, grind and wear, and a broken guard takes one blow. */
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  damageTotal, emptyBag, Health, packFor, parryWay, Player, strikeDamage, WEAPONS, Wielder, type PlayerInputData,
  type SwingData, type WeaponDangerDef, type EnemyDef,
} from "@infinite-tower/shared";
import { CHARGED_HEAVY, Fight, initPhysics, WEAR, type FightEvent } from "@infinite-tower/shared/fight";
import { ARENA, armed, enemy, FULL_HP, input, player, STATS, swings, SWORDSMAN } from "../fixtures.js";

await initPhysics();

const gear = () => ({ bag: emptyBag(), pack: packFor(null), quiver: packFor(null), equipment: armed() });
const pvp = () => new Fight({
  arena: ARENA, duel: true, enemies: [],
  players: [player({ x: 0, y: 0.05, z: 0 }, { gear: gear() }), player({ x: 0, y: 0.05, z: 1.6 }, { gear: gear() })],
});
type Script = (s: number) => Partial<PlayerInputData>;
const AIM = [{ aimX: 0, aimZ: 1, locked: 1 }, { aimX: 0, aimZ: -1, locked: 0 }] as const;

function play(fight: Fight, steps: number, a: Script, b: Script = () => ({})): FightEvent[] {
  const events: FightEvent[] = [];
  for (let i = 0; i < steps; i++) {
    const s = fight.steps + 1;
    fight.step([input({ ...AIM[0], ...a(s) }), input({ ...AIM[1], ...b(s) })]);
    events.push(...fight.events);
  }
  return events;
}
const swingOf = (fight: Fight, i: number): SwingData | null => fight.world.require(fight.players[i]!, Wielder).swing;
const PRESS = 5;
const charged = (way: "tb" | "lr" = "tb"): Script => (s) => ({ way, attack: s === PRESS ? "heavy" : null, heavyHeld: s >= PRESS });
const HEAVY = damageTotal(strikeDamage(WEAPONS.sword, "heavy", 1, STATS));

/** The step a charged heavy pressed at PRESS goes live. */
function chargedLive(): number {
  const probe = pvp();
  play(probe, PRESS, charged());
  while (!(swingOf(probe, 0)?.danger && swingOf(probe, 0)!.step > swingOf(probe, 0)!.liveAt)) play(probe, 1, charged());
  return probe.steps - 1;
}

describe("a danger blow in a rally", () => {
  test("a swing meeting it at any timing neither parries it nor is parried, and nobody is worn", () => {
    const live = chargedLive();
    for (let lead = 4; lead <= 40; lead += 4) {
      const fight = pvp();
      const events = play(fight, live + 60, charged(), (s) => ({ way: parryWay("tb"), attack: s === live - lead ? "light" : null }));
      assert.ok(!events.some((e) => e.type === "parry"), `lead ${lead}`);
      assert.ok(events.some((e) => e.type === "hit" && e.by === fight.players[0]), `lead ${lead}: it lands`);
      assert.equal(fight.world.require(fight.players[0]!, Health).wear, 0, `lead ${lead}`);
      assert.equal(fight.world.require(fight.players[0]!, Health).replyHold, 0, `lead ${lead}: no rally reply`);
    }
  });

  test("two charged heavies meeting never grind: both land", () => {
    const fight = pvp();
    const events = play(fight, 200, charged(), charged());
    assert.ok(!events.some((e) => e.type === "parry"));
    assert.equal(events.filter((e) => e.type === "hit").length, 2);
    for (const p of fight.players) assert.equal(fight.world.require(p, Health).grind, 0);
  });

  test("a charged heavy on a broken guard is the one big blow: one hit, not the two factors multiplied", () => {
    const fight = pvp(), them = fight.players[1]!;
    const events: FightEvent[] = [];
    for (let i = 0; i < 300; i++) {
      const s = swingOf(fight, 0);
      // Their guard breaks just as the blade comes: reeling for the whole break.
      if (s?.danger && s.step === s.liveAt - 2) {
        const h = fight.world.require(them, Health);
        Object.assign(h, { guardBroken: WEAR.breakTime, hitstun: WEAR.breakTime });
        fight.world.require(them, Player).action = "stagger";
      }
      events.push(...play(fight, 1, charged()));
    }
    const hits = events.filter((e) => e.type === "hit");
    assert.equal(hits.length, 1);
    const hit = hits[0]!;
    assert.ok(hit.type === "hit" && hit.blow === true);
    assert.ok(Math.abs(FULL_HP - fight.world.require(them, Health).hp - HEAVY * CHARGED_HEAVY.damageFactor) < 1e-6);
    assert.equal(fight.world.require(them, Health).guardBroken, 0, "the blow ended the break");
  });
});

const DANGER: WeaponDangerDef = {
  way: "tb", chargeTime: 0.35, holdTime: 0, damageFactor: 1.8, poiseFactor: 1.8, missOpenTime: 0.75,
  chance: 1, cooldown: 99, firstDelay: 0,
};
const kobold: EnemyDef = { ...SWORDSMAN, maxHp: 10_000, attacks: { weapon: swings({ danger: DANGER }) } };
const withKobold = () => new Fight({
  arena: ARENA, players: [player({ x: 0, y: 0.05, z: 0 }, { stats: { ...STATS, maxHp: 100_000 } as never })],
  enemies: [enemy(kobold, { x: 0, y: 0.05, z: 1.6 })],
});

describe("a Kobold's danger move waits out a rally and a broken guard", () => {
  test("never while it's in a rally", () => {
    const fight = withKobold(), k = fight.enemies[0]!;
    for (let i = 0; i < 240; i++) {
      fight.world.require(k, Health).wearDelay = 1;
      fight.step([input({})]);
      assert.equal(fight.world.require(k, Wielder).swing?.move ?? null, null);
    }
  });

  test("never on a guard-broken target", () => {
    const fight = withKobold(), p = fight.players[0]!;
    for (let i = 0; i < 240; i++) {
      fight.world.require(p, Health).guardBroken = 1;
      fight.step([input({})]);
      assert.equal(fight.world.require(fight.enemies[0]!, Wielder).swing?.move ?? null, null);
    }
  });

  test("with neither, it does use it (a control)", () => {
    const fight = withKobold();
    let used = false;
    for (let i = 0; i < 240 && !used; i++) {
      fight.step([input({})]);
      used = !!fight.world.require(fight.enemies[0]!, Wielder).swing?.move;
    }
    assert.ok(used);
  });
});
