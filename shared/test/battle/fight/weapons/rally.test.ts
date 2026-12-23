import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  chainKind, CHAIN, distXZ, emptyBag, Enemy, FIXED_DT, Health, HYBRID, packFor, parryWay, Player, Stamina, toSteps,
  WEAPONS, Wielder, wayStepsAfter, windupTime, type EnemyDef, type Entity, type ItemId, type PlayerInputData,
  type SwingDir, type WeaponAttackDef, type World,
} from "@infinite-tower/shared";
import { Fight, initPhysics, RALLY, rallyRecoilTime, WEAR, type FightEvent } from "@infinite-tower/shared/fight";
import {
  ARENA, BITER, bodyOf, CASTER, casts, enemy, FULL_HP, FULL_STAMINA, input, player, STATS, swings, SWORDSMAN, armed,
} from "../fixtures.js";

await initPhysics();

const pvp = (blade: ItemId = "sword") => new Fight({
  arena: ARENA, duel: true, enemies: [],
  players: [
    player({ x: 0, y: 0.05, z: 0 }, { gear: { bag: emptyBag(), pack: packFor(null), quiver: packFor(null), equipment: { ...armed(), rightHand: blade } } }),
    player({ x: 0, y: 0.05, z: 1.6 }, {
      vitals: { hp: FULL_HP, stamina: FULL_STAMINA },
      gear: { bag: emptyBag(), pack: packFor(null), quiver: packFor(null), equipment: { ...armed(), rightHand: blade } },
    }),
  ],
});
// Each looks at the other.
const AIM = [{ aimX: 0, aimZ: 1, locked: 1 }, { aimX: 0, aimZ: -1, locked: 0 }] as const;
const CLASH = toSteps(HYBRID.parry.clashTime);
/** A good gamer's reaction to a visual cue (the research's 0.25 s). */
const REACT = toSteps(0.25);

/** When a light of `way` pressed now by `e` would go live, steps from now. */
function liveIn(world: World, e: Entity, way: SwingDir, strike: "light" | "heavy" = "light"): number {
  const wielder = world.require(e, Wielder), weapon = WEAPONS.sword, hand = wielder.hands.active;
  const combo = wielder.comboTime > 0 ? wielder.chains[hand].combo : null;
  return wayStepsAfter(weapon, strike, windupTime(weapon, strike, chainKind(combo, way)), STATS.strength).liveAt;
}

type Plan = Partial<PlayerInputData>;

/** Steps both players with what each plans for the coming step. */
function stepBoth(fight: Fight, plans: [Plan, Plan]): FightEvent[] {
  fight.step([input({ ...AIM[0], ...plans[0] }), input({ ...AIM[1], ...plans[1] })]);
  return fight.events;
}

/** Player 0 swings lr; player 1 meets it from the right direction, its blade live just before. */
function openRally(fight: Fight): number {
  const press = 30, lands = press + liveIn(fight.world, fight.players[0]!, "lr");
  const answer = lands - (CLASH + 2) - liveIn(fight.world, fight.players[1]!, "lr");
  for (let s = 1; s < 200; s++) {
    const events = stepBoth(fight, [
      { way: "lr", attack: s === press ? "light" : null }, { way: "lr", attack: s === answer ? "light" : null }]);
    if (events.some((e) => e.type === "parry")) return fight.steps;
  }
  throw new Error("no parry");
}

describe("a directional parry", () => {
  test("wears the parried a lot and the parrier a little; the parried reels only a beat", () => {
    const fight = pvp();
    openRally(fight);
    const [me, them] = fight.players as [Entity, Entity];
    const h0 = fight.world.require(me, Health), h1 = fight.world.require(them, Health);
    assert.ok(Math.abs(h0.wear - WEAR.parried * FULL_STAMINA) < 1e-6, `parried ${h0.wear}`);
    assert.ok(Math.abs(h1.wear - WEAR.parrier * FULL_STAMINA) < 1e-6, `parrier ${h1.wear}`);
    assert.ok(Math.abs(h0.hitstun - rallyRecoilTime(1)) < 1e-6);
    assert.ok(WEAR.parried >= 3 * WEAR.perfectBlocked, "a directional parry wears 3-4x a timed block");
  });

  test("the parrier flows into its swing at once; the parried, reacting to it, can parry it back", () => {
    for (const way of ["lr", "rl", "tb", "bt"] as const) {
      const fight = pvp(), [me, them] = fight.players as [Entity, Entity];
      openRally(fight);
      const startsAt = fight.steps + 1;
      let answerAt = -1;
      const events: FightEvent[] = [];
      for (let s = fight.steps + 1; s < startsAt + 80; s++) {
        const theirs = fight.world.require(them, Wielder).swing;
        // Pressed on reaction to the reply's first frames.
        if (answerAt < 0 && theirs) answerAt = startsAt + REACT;
        events.push(...stepBoth(fight, [
          { way: parryWay(way), attack: s === answerAt ? "light" : null }, { way, attack: s === startsAt ? "light" : null }]));
      }
      const back = events.find((e) => e.type === "parry");
      assert.ok(back?.type === "parry" && back.by === me && !back.clash, `${way}: ${JSON.stringify(back)} answered ${answerAt - startsAt}`);
      assert.ok(answerAt - startsAt >= REACT, `${way}: reacted in time`);
    }
  });

  test("a held block raised on reaction stops the swing that follows: the safe answer", () => {
    const fight = pvp(), [me] = fight.players as [Entity, Entity];
    openRally(fight);
    const startsAt = fight.steps + 1, events: FightEvent[] = [];
    for (let s = startsAt; s < startsAt + 80; s++) {
      events.push(...stepBoth(fight, [{ block: s >= startsAt + REACT }, { way: "tb", attack: s === startsAt ? "light" : null }]));
    }
    assert.ok(events.some((e) => e.type === "block" && e.target === me));
    assert.ok(!events.some((e) => e.type === "hit" && e.target === me));
  });

  test("the parried swing never lands late on the parrier's riposte", () => {
    const fight = pvp(), [, them] = fight.players as [Entity, Entity];
    openRally(fight);
    const events: FightEvent[] = [];
    for (let s = 0; s < 40; s++) events.push(...stepBoth(fight, [{}, { way: "rl", attack: s === 0 ? "light" : null }]));
    assert.ok(!events.some((e) => e.type === "hit" && e.target === them));
  });
});

describe("a rally always ends", () => {
  test("two perfect parriers, each parrying the other's swing back at once: someone's guard breaks in a few", () => {
    const fight = pvp(), events: FightEvent[] = [];
    openRally(fight);
    let parries = 1, broke: Entity | null = null;
    const ways: SwingDir[] = ["tb", "lr", "bt", "rl"];
    for (let round = 0; round < 20 && broke === null; round++) {
      const last = events.filter((e) => e.type === "parry").at(-1);
      const parrier = last?.type === "parry" ? last.by : fight.players[1]!;
      const i = fight.players.indexOf(parrier), j = 1 - i, way = ways[round % 4]!;
      const startsAt = fight.steps + 1;
      let answerAt = -1, done = false;
      for (let s = startsAt; s < startsAt + 120 && !done; s++) {
        const theirs = fight.world.require(parrier, Wielder).swing;
        if (answerAt < 0 && theirs) answerAt = startsAt + REACT;
        const plans: [Plan, Plan] = [{}, {}];
        plans[i] = { way, attack: s === startsAt ? "light" : null };
        plans[j] = { way: parryWay(way), attack: s === answerAt ? "light" : null };
        for (const e of stepBoth(fight, plans)) {
          events.push(e);
          if (e.type === "parry") { parries++; done = true; }
          if (e.type === "guardBreak") broke = e.target;
          if (e.type === "hit") done = true;
        }
      }
      if (!done) break;
    }
    assert.ok(broke !== null, `no break after ${parries} parries`);
    assert.ok(parries >= 3 && parries <= 8, `${parries} parries`);
  });
});

describe("wear fades slowly", () => {
  test("held for a second, then fading by its share a second; stamina refills only to what wear leaves", () => {
    const fight = pvp(), [me] = fight.players as [Entity, Entity];
    openRally(fight);
    const health = fight.world.require(me, Health), stamina = fight.world.require(me, Stamina);
    const worn = health.wear;
    for (let s = 0; s < toSteps(WEAR.fadeDelay) - 2; s++) stepBoth(fight, [{}, {}]);
    assert.equal(health.wear, worn, "held at first");
    for (let s = 0; s < toSteps(1); s++) stepBoth(fight, [{}, {}]);
    const faded = worn - health.wear;
    assert.ok(faded > 0 && faded <= WEAR.fadeShare * FULL_STAMINA + 1e-6, `${faded}`);
    assert.ok(stamina.value <= FULL_STAMINA - health.wear + 1e-6, "the worn top stays empty");
    for (let s = 0; s < toSteps(15); s++) stepBoth(fight, [{}, {}]);
    assert.equal(health.wear, 0);
    assert.equal(stamina.value, FULL_STAMINA);
  });
});

describe("a monster's wear fades by its poise regain only", () => {
  /** How much wear `def` sheds in one step, its poise down and worn, far from the player. */
  function fadedInAStep(def: EnemyDef): number {
    const fight = new Fight({
      arena: ARENA, players: [player({ x: 0, y: 0.05, z: -6 })], enemies: [enemy(def, { x: 0, y: 0.05, z: 6 })],
    });
    const it = fight.enemies[0]!, health = fight.world.require(it, Health);
    fight.world.require(it, Enemy).poise = def.poise / 4;
    Object.assign(health, { wear: def.poise / 2, wearDelay: 0 });
    fight.step([input({})]);
    return def.poise / 2 - health.wear;
  }

  test("a caster, the one monster with stamina, sheds it at the same rule as any other", () => {
    const caster: EnemyDef = { ...CASTER, poise: 40, poiseRegen: 100, attacks: { skill: casts({ firstDelay: 999 }) } };
    const other: EnemyDef = { ...caster, attacks: {} };
    const rule = WEAR.fadeShare * caster.poise * FIXED_DT;
    for (const def of [other, caster]) {
      const faded = fadedInAStep(def);
      assert.ok(Math.abs(faded - rule) < 1e-9, `${def.attacks.skill ? "caster" : "other"}: ${faded} vs ${rule}`);
    }
  });
});

describe("two heavies meeting", () => {
  test("grind for a split second, unhurt, then both slide back about a step and are free", () => {
    const fight = pvp(), [me, them] = fight.players as [Entity, Entity];
    const press = 30, live0 = press + liveIn(fight.world, me, "lr", "heavy");
    const answer = live0 - liveIn(fight.world, them, "lr", "heavy");
    const before = distXZ(bodyOf(fight, me).pos, bodyOf(fight, them).pos), events: FightEvent[] = [];
    let grindAt = -1;
    for (let s = 1; s < live0 + 60; s++) {
      events.push(...stepBoth(fight, [
        { way: "lr", attack: s === press ? "heavy" : null }, { way: "lr", attack: s === answer ? "heavy" : null }]));
      if (grindAt < 0 && fight.events.some((e) => e.type === "parry" && e.grind)) {
        grindAt = fight.steps;
        assert.ok(fight.world.require(me, Health).grind > 0 && fight.world.require(them, Health).grind > 0);
      }
    }
    assert.ok(grindAt > 0, "they ground");
    assert.ok(!events.some((e) => e.type === "hit"));
    const apart = distXZ(bodyOf(fight, me).pos, bodyOf(fight, them).pos) - before;
    assert.ok(apart > 1.2 && apart < 2.6, `slid ${apart.toFixed(2)} m apart`);
    for (const e of [me, them]) assert.notEqual(fight.world.require(e, Player).action, "stagger");
  });
});

describe("a beast's guard breaks by wear too (for the monster rally to come)", () => {
  test("a perfect block on its bite wears its poise; worn out it goes down, and the next blow is the big one", () => {
    const def: EnemyDef = { ...BITER, poise: 36, poiseRegen: 0, attacks: { lunge: { ...BITER.attacks.lunge!, cooldown: 0.8 } } };
    const fight = new Fight({ arena: ARENA, players: [player({ x: 0, y: 0.05, z: 0 })], enemies: [enemy(def, { x: 0, y: 0.05, z: 2 })] });
    const it = fight.enemies[0]!, beast = fight.world.require(it, Enemy), events: FightEvent[] = [];
    let perfects = 0;
    for (let s = 0; s < 3000 && !events.some((e) => e.type === "guardBreak"); s++) {
      // A fresh press every 32 steps, just past the mash guard: some land in the perfect window.
      fight.step([input({ locked: 0, block: s % 32 !== 0 })]);
      for (const e of fight.events) {
        events.push(e);
        if (e.type === "block" && e.perfect && e.by === it) {
          perfects++;
          if (perfects === 1) {
            assert.ok(Math.abs(def.poise - beast.poise - WEAR.perfectBlocked * def.poise) < 1e-6, `${beast.poise}`);
            beast.poise = 1;
          }
        }
      }
    }
    assert.ok(events.some((e) => e.type === "guardBreak" && e.target === it), `perfect blocks ${perfects}`);
    assert.ok(fight.world.require(it, Health).guardBroken > 0);
    const blows: FightEvent[] = [];
    for (let s = 0; s < 80; s++) {
      fight.step([input({ locked: 0, way: "lr", attack: s === 0 ? "light" : null })]);
      blows.push(...fight.events.filter((e) => e.type === "hit" && e.target === it));
    }
    assert.ok(blows.length === 1 && blows[0]!.type === "hit" && blows[0]!.blow, JSON.stringify(blows));
    assert.equal(beast.poise, def.poise);
  });
});

describe("a Kobold rallies", () => {
  const RALLYING = (over: Partial<WeaponAttackDef["rally"] & object> = {}): EnemyDef => ({
    ...SWORDSMAN, maxHp: 10_000,
    attacks: {
      weapon: swings({
        minChain: 1, maxChain: 1, cooldown: 99, firstDelay: 99, parryChance: 1,
        rally: { beatTime: 0.15, stabChance: 0, feintChance: 0, parryChance: 1, misreadChance: 0, ...over },
      }),
    },
  });
  const duelIt = (def: EnemyDef) => new Fight({
    arena: ARENA, players: [player({ x: 0, y: 0.05, z: 0 })], enemies: [enemy(def, { x: 0, y: 0.05, z: 2 })],
  });

  test("having parried, it flows into its own swing a beat later, wound up no quicker than the floor", () => {
    const fight = duelIt(RALLYING()), it = fight.enemies[0]!, wielder = fight.world.require(it, Wielder);
    let parried = -1, swungAt = -1;
    for (let s = 1; s < 300 && swungAt < 0; s++) {
      fight.step([input({ locked: 0, way: "lr", attack: s === 20 ? "light" : null })]);
      if (parried < 0 && fight.events.some((e) => e.type === "parry" && e.by === it)) parried = fight.steps;
      else if (parried > 0 && wielder.swing?.step === 1) swungAt = fight.steps;
    }
    assert.ok(parried > 0 && swungAt > 0);
    assert.ok(swungAt - parried <= toSteps(RALLY.recoilTime + 0.15) + 2, `${swungAt - parried} steps on`);
    assert.ok(wielder.swing!.liveAt >= toSteps(CHAIN.minWindupTime));
  });

  test("worn, it parries a swing back; misreading, it swings the wrong way and is hit", () => {
    const run = (misreadChance: number) => {
      const fight = duelIt(RALLYING({ misreadChance })), [me] = fight.players as [Entity], it = fight.enemies[0]!;
      fight.world.require(it, Health).wearDelay = 5;
      const events: FightEvent[] = [];
      for (let s = 1; s < 120; s++) {
        fight.step([input({ locked: 0, way: "tb", attack: s === 20 ? "light" : null })]);
        events.push(...fight.events);
      }
      return { parried: events.some((e) => e.type === "parry" && e.by === it), hit: events.some((e) => e.type === "hit" && e.by === me) };
    };
    assert.deepEqual(run(0), { parried: true, hit: false });
    assert.deepEqual(run(1), { parried: false, hit: true });
  });

  test("its mix-ups: a stab, and a heavy faked into a quick light from another side", () => {
    const followUp = (over: object) => {
      const fight = duelIt(RALLYING(over)), it = fight.enemies[0]!, wielder = fight.world.require(it, Wielder);
      const swings: { attack: string; way: string }[] = [], events: FightEvent[] = [];
      let parried = false;
      for (let s = 1; s < 260; s++) {
        fight.step([input({ locked: 0, way: "lr", attack: s === 20 ? "light" : null, block: parried })]);
        events.push(...fight.events);
        parried ||= fight.events.some((e) => e.type === "parry" && e.by === it);
        if (parried && wielder.swing?.step === 1) swings.push({ attack: wielder.swing.attack, way: wielder.swing.way });
      }
      return { swings, feinted: events.some((e) => e.type === "feint" && e.by === it) };
    };
    const stab = followUp({ stabChance: 1 });
    assert.equal(stab.swings[0]?.way, "stab");
    const fake = followUp({ feintChance: 1 });
    assert.ok(fake.feinted, "fakes the heavy");
    assert.equal(fake.swings[0]?.attack, "heavy");
    assert.equal(fake.swings[1]?.attack, "light");
    assert.notEqual(fake.swings[1]?.way, fake.swings[0]?.way, "from another side");
    void FIXED_DT;
  });
});

describe("bursting into a rally (burst.ts)", () => {
  const far = () => new Fight({
    arena: ARENA, duel: true, enemies: [],
    players: [
      player({ x: 0, y: 0.05, z: -6 }, { gear: { bag: emptyBag(), pack: packFor(null), quiver: packFor(null), equipment: armed() } }),
      player({ x: 0, y: 0.05, z: 3 }, { gear: { bag: emptyBag(), pack: packFor(null), quiver: packFor(null), equipment: armed() } }),
    ],
  });
  const gap = (fight: Fight) => bodyOf(fight, fight.players[1]!).pos.z - bodyOf(fight, fight.players[0]!).pos.z;

  test("a running strike met from the right direction is parried: its carry ends, nobody slides through", () => {
    const fight = far(), [me, them] = fight.players as [Entity, Entity];
    stepBoth(fight, [{}, {}]);
    let pressed = -1, answerAt = -1, parriedAt = -1;
    for (let s = 0; s < 400 && parriedAt < 0; s++) {
      const mine = fight.world.require(me, Wielder).swing;
      const run: Plan = { moveZ: 1, dodge: true, way: "lr" };
      if (pressed < 0 && fight.world.require(me, Player).action === "run" && gap(fight) < 5) {
        pressed = fight.steps + 1;
        run.attack = "light";
      }
      if (mine && answerAt < 0) answerAt = fight.steps + mine.liveAt - mine.step - (CLASH + 3) - liveIn(fight.world, them, "lr");
      const events = stepBoth(fight, [run, { way: "lr", attack: fight.steps + 1 === answerAt ? "light" : null }]);
      if (events.some((e) => e.type === "parry" && e.by === them && !e.clash)) parriedAt = fight.steps;
    }
    assert.ok(pressed > 0, "it ran in and struck");
    assert.ok(parriedAt > 0, "the running strike was parried");
    assert.equal(fight.world.require(me, Wielder).swing, null, "its swing is over");
    for (let s = 0; s < 30; s++) stepBoth(fight, [{}, {}]);
    const v = bodyOf(fight, me).vel;
    assert.ok(Math.hypot(v.x, v.z) < 0.5, `still moving ${Math.hypot(v.x, v.z)}`);
    assert.ok(gap(fight) > 0.5, `${gap(fight)} m between them`);
    assert.ok(fight.world.require(me, Health).wear > 0, "the runner is worn");
  });

  test("two running heavies meeting grind and slide apart, neither through the other", () => {
    const fight = far(), [me, them] = fight.players as [Entity, Entity];
    stepBoth(fight, [{}, {}]);
    let grind = false, struck = false, closest = Infinity;
    for (let s = 0; s < 400 && !grind; s++) {
      const running = fight.world.require(me, Player).action === "run" && fight.world.require(them, Player).action === "run";
      const strike: boolean = !struck && running && gap(fight) < 7;
      struck ||= strike;
      const events = stepBoth(fight, [
        { moveZ: 1, dodge: true, way: "lr", attack: strike ? "heavy" : null },
        { moveZ: -1, dodge: true, way: "lr", attack: strike ? "heavy" : null }]);
      grind = events.some((e) => e.type === "parry" && e.grind === true);
      closest = Math.min(closest, gap(fight));
    }
    assert.ok(struck && grind, "they ground");
    const at = gap(fight);
    for (let s = 0; s < 40; s++) {
      stepBoth(fight, [{}, {}]);
      closest = Math.min(closest, gap(fight));
    }
    assert.ok(gap(fight) > at + 0.8, `slid back from ${at.toFixed(2)} to ${gap(fight).toFixed(2)} m`);
    assert.ok(closest > 0.3, `never through: ${closest.toFixed(2)} m at the closest`);
  });
});

describe("the Kobold's chase strike waits out a rally", () => {
  const chaser: EnemyDef = {
    ...SWORDSMAN, maxHp: 10_000,
    attacks: { weapon: swings({ firstDelay: 0.5, cooldown: 0.5, burst: { minM: 3.2, maxM: 7, awaySpeed: 1.5 } }) },
  };
  const chases = (worn: "foe" | "me" | "broken" | null) => {
    const fight = new Fight({
      arena: ARENA, players: [player({ x: 0, y: 0.05, z: -1 })], enemies: [enemy(chaser, { x: 0, y: 0.05, z: 3 })],
    });
    const [me] = fight.players as [Entity], it = fight.enemies[0]!, wielder = fight.world.require(it, Wielder);
    for (let s = 0; s < 240; s++) {
      if (worn === "foe") fight.world.require(it, Health).wearDelay = 1;
      if (worn === "me") fight.world.require(me, Health).wearDelay = 1;
      if (worn === "broken") fight.world.require(me, Health).guardBroken = 1;
      fight.step([input({ locked: 0, moveZ: -1 })]);
      if (wielder.swing?.burst) return true;
    }
    return false;
  };

  test("backing off, a player is run down; in a rally or a broken guard, never", () => {
    assert.equal(chases(null), true, "it chases when nothing's on");
    assert.equal(chases("foe"), false, "itself worn");
    assert.equal(chases("me"), false, "its target worn");
    assert.equal(chases("broken"), false, "its target's guard broken");
  });
});
