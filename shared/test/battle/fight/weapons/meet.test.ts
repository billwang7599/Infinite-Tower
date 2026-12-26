/** Meeting a monster's attack with a cut (meet.ts): knocked aside, worn, down for the one big blow. */
import assert from "node:assert/strict";
import { before, describe, test } from "node:test";
import {
  chainKind, Enemy, FIXED_DT, Health, Player, toSteps, WEAPONS, Wielder, wayStepsAfter, windupTime, type EnemyDef,
  type Entity, type MeetFrom, type PlayerInputData, type SwingDir,
} from "@infinite-tower/shared";
import { Fight, initPhysics, MEET, type FightEvent } from "@infinite-tower/shared/fight";
import { ARENA, BOAR, bodyOf, enemy, input, LURKER, player, slam, STATS, WOLF } from "../fixtures.js";

before(() => initPhysics());

const MEETING_BOAR: EnemyDef = { ...BOAR, maxHp: 10_000, poiseRegen: 0, attacks: { lunge: { ...BOAR.attacks.lunge!, meet: "front" } } };
const fightWith = (def: EnemyDef, at = 2.4): Fight => new Fight({
  arena: ARENA, players: [player({ x: 0, y: 0.05, z: 0 }, { stats: { ...STATS, maxHp: 100_000 } as never })],
  enemies: [enemy(def, { x: 0, y: 0.05, z: at })],
});
type Plan = (s: number) => Partial<PlayerInputData>;
const AIM = { aimX: 0, aimZ: 1, locked: 0 };

function play(fight: Fight, steps: number, plan: Plan = () => ({})): FightEvent[] {
  const events: FightEvent[] = [];
  for (let i = 0; i < steps; i++) {
    const s = fight.steps + 1;
    fight.step([input({ ...AIM, ...plan(s) })]);
    events.push(...fight.events);
  }
  return events;
}
const beastHit = (fight: Fight, events: FightEvent[]) => events.find((e) => e.type === "hit" && e.by === fight.enemies[0]);

/** The step its first attack lands on a player who does nothing, and steps from a light's press to its blade going live. */
function firstLanding(def: EnemyDef): { lands: number; liveIn: number } {
  const fight = fightWith(def);
  for (let i = 0; i < 600; i++) {
    const events = play(fight, 1);
    if (beastHit(fight, events)) {
      const probe = fightWith(STILL), at = probe.steps + 1;
      play(probe, 1, () => ({ attack: "light", way: "lr" }));
      const s = probe.world.require(probe.players[0]!, Wielder).swing!;
      void at;
      return { lands: fight.steps, liveIn: s.liveAt };
    }
  }
  throw new Error("it never attacked");
}
const STILL: EnemyDef = { ...BOAR, attacks: {} };

/** Steps from pressing a light of `way` now to its blade going live, its chain counted. */
function liveIn(fight: Fight, e: Entity, way: SwingDir): number {
  const wielder = fight.world.require(e, Wielder), hand = wielder.hands.active;
  const combo = wielder.comboTime > 0 ? wielder.chains[hand].combo : null;
  return wayStepsAfter(WEAPONS.sword, "light", windupTime(WEAPONS.sword, "light", chainKind(combo, way)), STATS.strength).liveAt;
}

/** A light of `way` pressed so its blade goes live `lead` steps before the attack would land. */
const cutAt = (def: EnemyDef, lead: number, way: "lr" | "rl" | "tb" | "bt" = "lr", attack: "light" | "stab" = "light"): Plan => {
  const { lands, liveIn } = firstLanding(def);
  const press = lands - lead - liveIn;
  return (s) => ({ way, attack: s === press ? attack : null });
};

describe("a cut meets a monster's lunge", () => {
  test("timed right, the lunge is knocked aside: no hit, the beast reels a beat and is worn, the cut ends free", () => {
    let met = 0;
    for (let lead = 0; lead <= 12; lead += 2) {
      const fight = fightWith(MEETING_BOAR), it = fight.enemies[0]!, me = fight.players[0]!;
      const events = play(fight, 200, cutAt(MEETING_BOAR, lead));
      const meet = events.find((e) => e.type === "meet");
      if (!meet) continue;
      met++;
      assert.ok(!events.slice(0, events.indexOf(meet) + 1).some((e) => e.type === "hit" && e.target === me), `lead ${lead}`);
      assert.ok(Math.abs(MEETING_BOAR.poise - fight.world.require(it, Enemy).poise - MEET.wear * MEETING_BOAR.poise) < 1e-6
        || fight.world.require(it, Health).wear > 0, `lead ${lead}: worn`);
    }
    assert.ok(met >= 3, `met at ${met} of 7 timings`);
  });

  test("the met beast reels about MEET.recoilTime, the player is never held", () => {
    const fight = fightWith(MEETING_BOAR), it = fight.enemies[0]!;
    const plan = cutAt(MEETING_BOAR, 2);
    let reeled = 0, metAt = -1;
    for (let i = 0; i < 200; i++) {
      const events = play(fight, 1, plan);
      if (events.some((e) => e.type === "meet")) metAt = fight.steps;
      if (metAt > 0 && fight.world.require(it, Enemy).state === "staggered") reeled++;
      assert.notEqual(fight.world.require(fight.players[0]!, Player).action, "stagger");
    }
    assert.ok(metAt > 0);
    assert.ok(Math.abs(reeled - toSteps(MEET.recoilTime)) <= 2, `${reeled} steps`);
    assert.equal(fight.world.require(fight.players[0]!, Wielder).swing, null, "the cut ended at the meet");
  });

  test("too early, it lands as before; a stab never meets", () => {
    const early = fightWith(MEETING_BOAR);
    const events = play(early, 200, cutAt(MEETING_BOAR, 60));
    assert.ok(!events.some((e) => e.type === "meet"));
    assert.ok(beastHit(early, events));
    const stab = fightWith(MEETING_BOAR);
    const stabbed = play(stab, 200, cutAt(MEETING_BOAR, 4, "lr", "stab"));
    assert.ok(!stabbed.some((e) => e.type === "meet"));
  });

  test("a cut still driving at it as the lunge lands meets it: the window spans the cut's drive, a learnable beat", () => {
    const met: number[] = [];
    for (let lead = -16; lead <= 20; lead++) {
      const fight = fightWith(MEETING_BOAR);
      if (play(fight, 200, cutAt(MEETING_BOAR, lead)).some((e) => e.type === "meet")) met.push(lead);
    }
    assert.ok(met.length >= toSteps(0.33), `met at ${met.length} steps of timing (${met.join(",")})`);
    assert.ok(met.some((lead) => lead <= -toSteps(0.15)), "a cut going live 0.15 s after it lands still meets it");
  });

  test("mashing opens no window: a cut chained straight off another never meets, however it's timed", () => {
    // It lunges a while in, so there's time for a string first.
    const later: EnemyDef = { ...MEETING_BOAR, attacks: { lunge: { ...MEETING_BOAR.attacks.lunge!, firstDelay: 2 } } };
    const { lands } = firstLanding(later), probe = fightWith(STILL);
    play(probe, 1, () => ({ attack: "light", way: "rl" }));
    const first = probe.world.require(probe.players[0]!, Wielder).swing!;
    for (let press = lands - 50; press <= lands; press += 2) {
      // The one before it ends a step before this one is pressed: a string, no rest between.
      const before = press - first.endAt - 1, fight = fightWith(later);
      const events = play(fight, 200, (s) => ({ way: s === before ? "rl" : "lr", attack: s === before || s === press ? "light" : null }));
      assert.ok(!events.some((e) => e.type === "meet"), `pressed at ${press}, landing at ${lands}`);
    }
    // A control: the same cut on its own, rested, does meet at some of these timings.
    const alone = [...Array(26).keys()].map((k) => lands - 50 + 2 * k).filter((press) => {
      const fight = fightWith(later);
      return play(fight, 200, (s) => ({ way: "lr", attack: s === press ? "light" : null })).some((e) => e.type === "meet");
    });
    assert.ok(alone.length > 0, "rested, it meets");
  });

  test("a mashed cut that would have met is beaten aside: one beatenAside event, the attack still lands, nothing else changes", () => {
    const later: EnemyDef = { ...MEETING_BOAR, attacks: { lunge: { ...MEETING_BOAR.attacks.lunge!, firstDelay: 2 } } };
    const { lands } = firstLanding(later), probe = fightWith(STILL);
    play(probe, 1, () => ({ attack: "light", way: "rl" }));
    const first = probe.world.require(probe.players[0]!, Wielder).swing!;
    // Rested timings that meet, then the same cuts pressed straight off another.
    const meetsAlone = [...Array(26).keys()].map((k) => lands - 50 + 2 * k).filter((press) =>
      play(fightWith(later), 200, (s) => ({ way: "lr", attack: s === press ? "light" : null })).some((e) => e.type === "meet"));
    let beaten = 0;
    for (const press of meetsAlone) {
      const before = press - first.endAt - 1, plan: Plan = (s) => ({ way: s === before ? "rl" : "lr", attack: s === before || s === press ? "light" : null });
      const fight = fightWith(later), events = play(fight, 200, plan);
      const aside = events.filter((e) => e.type === "beatenAside");
      if (aside.length === 0) continue;
      beaten++;
      assert.equal(aside.length, 1, `pressed at ${press}: once`);
      assert.deepEqual(aside[0], { type: "beatenAside", by: fight.players[0], target: fight.enemies[0] });
      assert.ok(!events.some((e) => e.type === "meet"), "never also a meet");
      assert.ok(beastHit(fight, events), `pressed at ${press}: the attack still lands`);
      // The cue is only a cue: the same fight, events left out, plays out the same.
      const twin = fightWith(later);
      play(twin, 200, plan);
      assert.equal(twin.world.require(twin.players[0]!, Health).hp, fight.world.require(fight.players[0]!, Health).hp);
      assert.equal(twin.world.require(twin.enemies[0]!, Health).hp, fight.world.require(fight.enemies[0]!, Health).hp);
    }
    assert.ok(beaten > 0, `some mashed cut was beaten aside (of ${meetsAlone.length} meeting timings)`);
  });

  test("a beast without meet data is never met (a control: it trades as before)", () => {
    const plain: EnemyDef = { ...MEETING_BOAR, attacks: { lunge: { ...BOAR.attacks.lunge! } } };
    for (let lead = 0; lead <= 12; lead += 2) {
      const fight = fightWith(plain);
      const events = play(fight, 200, cutAt(plain, lead));
      assert.ok(!events.some((e) => e.type === "meet"), `lead ${lead}`);
      assert.ok(beastHit(fight, events), `lead ${lead}: it lands`);
    }
  });
});

describe("the exchange always ends", () => {
  test("meeting every lunge wears it down in a few; it goes down once, takes one big blow, and gets up with its poise back", () => {
    const fight = fightWith(MEETING_BOAR), it = fight.enemies[0]!, me = fight.players[0]!;
    let meets = 0, broke = -1, pressed = false;
    const windupSteps = toSteps(BOAR.attacks.lunge!.windup);
    for (let i = 0; i < 60 * 30 && broke < 0; i++) {
      const beast = fight.world.require(it, Enemy);
      // Pressed so the cut goes live as the lunge comes out.
      const left = windupSteps - Math.round(beast.stateTime / FIXED_DT);
      const press: boolean = beast.state === "lungeWindup" && left === liveIn(fight, me, "lr") && !pressed;
      pressed = beast.state === "lungeWindup" && (pressed || press);
      const events = play(fight, 1, () => ({ way: "lr", attack: press ? "light" : null }));
      for (const e of events) {
        if (e.type === "meet") meets++;
        if (e.type === "guardBreak" && e.target === it) broke = fight.steps;
      }
    }
    assert.ok(broke > 0, `no break after ${meets} meets`);
    assert.ok(meets >= 3 && meets <= 7, `${meets} meets`);
    assert.equal(fight.world.require(it, Enemy).state, "staggered");
    const hits: FightEvent[] = [];
    let poiseAfterBlow = -1;
    for (let i = 0; i < 120; i++) {
      for (const e of play(fight, 1, (s) => ({ way: "tb", attack: s === broke + 2 || s === broke + 40 ? "light" : null }))) {
        if (e.type !== "hit" || e.target !== it) continue;
        hits.push(e);
        if (e.blow) poiseAfterBlow = fight.world.require(it, Enemy).poise;
      }
    }
    assert.equal(hits.length, 2, JSON.stringify(hits));
    assert.equal(hits.filter((e) => e.type === "hit" && e.blow).length, 1, "only the first is the big blow");
    assert.equal(poiseAfterBlow, MEETING_BOAR.poise, "up again with its poise back");
    assert.equal(fight.world.require(it, Health).guardBroken, 0);
    assert.notEqual(fight.world.require(me, Player).action, "stagger");
  });
});

describe("each monster's own", () => {
  test("a wolf's pounce is met by a cut live as it leaps in", () => {
    const def: EnemyDef = { ...WOLF, maxHp: 10_000, attacks: { pounce: { ...WOLF.attacks.pounce!, meet: "front" } } };
    let met = 0;
    for (let lead = 0; lead <= 14; lead += 2) {
      const fight = new Fight({
        arena: ARENA, players: [player({ x: 0, y: 0.05, z: 0 }, { stats: { ...STATS, maxHp: 100_000 } as never })],
        enemies: [enemy(def, { x: 0, y: 0.05, z: 4 })],
      });
      const { lands, liveIn } = (() => {
        const probe = new Fight({ arena: ARENA, players: [player({ x: 0, y: 0.05, z: 0 })], enemies: [enemy(def, { x: 0, y: 0.05, z: 4 })] });
        for (let i = 0; i < 900; i++) {
          probe.step([input({ ...AIM, locked: 0 })]);
          if (probe.events.some((e) => e.type === "hit")) return { lands: probe.steps, liveIn: firstLanding(MEETING_BOAR).liveIn };
        }
        throw new Error("no pounce");
      })();
      const press = lands - lead - liveIn;
      // The wolf circles: aim at it.
      for (let i = 0; i < 900 && fight.steps < lands + 30; i++) {
        const w = bodyOf(fight, fight.enemies[0]!).pos, me = bodyOf(fight, fight.players[0]!).pos;
        const dx = w.x - me.x, dz = w.z - me.z, d = Math.hypot(dx, dz) || 1;
        const s = fight.steps + 1;
        fight.step([input({ locked: 0, aimX: dx / d, aimZ: dz / d, way: "lr", attack: s === press ? "light" : null })]);
        if (fight.events.some((e) => e.type === "meet")) met++;
      }
    }
    assert.ok(met >= 1, "some timing meets it");
  });

  test("a lurker's sweep is met only from its side; its slam never", () => {
    const from: MeetFrom = "rl";
    const def: EnemyDef = {
      ...LURKER, maxHp: 10_000, attacks: { slam: slam({ firstDelay: 0, sweep: { ...slam({}).sweep, meet: from } }) },
    };
    // Beside it, so it sweeps.
    const beside = () => new Fight({
      arena: ARENA, players: [player({ x: 0, y: 0.05, z: 0 }, { stats: { ...STATS, maxHp: 100_000 } as never })],
      enemies: [enemy(def, { x: 0, y: 0.05, z: 1.8 }, Math.PI / 2)],
    });
    const probe = beside();
    let lands = -1;
    for (let i = 0; i < 400 && lands < 0; i++) {
      probe.step([input({ ...AIM })]);
      if (probe.events.some((e) => e.type === "hit")) lands = probe.steps;
    }
    assert.ok(lands > 0, "it sweeps");
    const liveIn = firstLanding(MEETING_BOAR).liveIn;
    const tryWay = (way: "lr" | "rl" | "tb") => [0, 2, 4, 6, 8].some((lead) => {
      const fight = beside(), press = lands - lead - liveIn;
      return play(fight, lands + 20, (s) => ({ way, attack: s === press ? "light" : null })).some((e) => e.type === "meet");
    });
    assert.ok(tryWay("rl"), "met from its side");
    assert.ok(!tryWay("lr"), "not from the other side");
    assert.ok(!tryWay("tb"), "not across it");

    const front = new Fight({
      arena: ARENA, players: [player({ x: 0, y: 0.05, z: 0 }, { stats: { ...STATS, maxHp: 100_000 } as never })],
      enemies: [enemy(def, { x: 0, y: 0.05, z: 2.2 })],
    });
    const events = play(front, 300, (s) => ({ way: "lr", attack: s % 10 === 0 ? "light" : null }));
    assert.ok(events.some((e) => e.type === "slam"), "it slammed");
    assert.ok(!events.some((e) => e.type === "meet"), "a slam is never met");
  });
});
