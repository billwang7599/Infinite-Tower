import assert from "node:assert/strict";
import { before, describe, test } from "node:test";
import {
  Body, Enemy, FIXED_DT, Health, Player, Wielder, type EnemyDef, type WeaponDangerDef,
  type WindupDangerDef,
} from "@infinite-tower/shared";
import { Fight, initPhysics, type FightEvent } from "@infinite-tower/shared/fight";
import { ARENA, BOAR, enemy, input, LURKER, player, slam, STATS, swings, SWORDSMAN } from "../fixtures.js";

before(() => initPhysics());

const DANGER: WeaponDangerDef = {
  way: "tb", chargeTime: 0.35, holdTime: 0, damageFactor: 1.8, poiseFactor: 1.8, missOpenTime: 0.75,
  chance: 1, cooldown: 99, firstDelay: 0,
};
const kobold = (danger: Partial<WeaponDangerDef> = {}): EnemyDef => ({
  ...SWORDSMAN, maxHp: 10_000, attacks: { weapon: swings({ danger: { ...DANGER, ...danger } }) },
});

const fightWith = (defs: EnemyDef[], at = 1.6): Fight => new Fight({
  arena: ARENA, players: [player({ x: 0, y: 0.05, z: 0 }, { stats: { ...STATS, maxHp: 100_000 } as never })],
  enemies: defs.map((def, i) => enemy(def, { x: i * 1.2 - (defs.length - 1) * 0.6, y: 0.05, z: at })),
});
const swingOf = (fight: Fight, i = 0) => fight.world.require(fight.enemies[i]!, Wielder).swing;
const BLOCKING = input({ block: true, aimZ: 1, locked: 0 });

describe("an enemy's danger swing", () => {
  test("a charged heavy along its own way that goes off the moment it's charged, through a held block", () => {
    const fight = fightWith([kobold()]);
    const events: FightEvent[] = [];
    let charged = -1, wentOn = -1, liveAt = -1;
    for (let i = 0; i < 240 && liveAt < 0; i++) {
      fight.step([BLOCKING]);
      events.push(...fight.events);
      const s = swingOf(fight);
      if (!s) continue;
      assert.equal(s.attack, "heavy");
      assert.equal(s.way, "tb");
      if (s.danger && charged < 0) charged = fight.steps;
      if (charged > 0 && wentOn < 0 && s.step >= s.driveAt) wentOn = fight.steps;
      if (s.step > s.liveAt) liveAt = fight.steps;
    }
    assert.ok(charged > 0 && wentOn - charged <= 1, `charged ${charged}, went on ${wentOn}`);
    for (let i = 0; i < 30; i++) { fight.step([BLOCKING]); events.push(...fight.events); }
    assert.ok(events.some((e) => e.type === "hit" && e.by === fight.enemies[0]), "it hits through the block");
    assert.ok(!events.some((e) => e.type === "block"));
  });

  test("its wind-up is big: 0.9 s or more from its start to its blade going live", () => {
    const fight = fightWith([kobold()]);
    let started = -1;
    for (let i = 0; i < 240; i++) {
      fight.step([input({})]);
      const s = swingOf(fight);
      if (s && started < 0) started = fight.steps;
      if (s && s.step > s.liveAt) break;
    }
    const s = swingOf(fight)!;
    assert.ok((s.liveAt + s.charge) * FIXED_DT >= 0.9, `${(s.liveAt + s.charge) * FIXED_DT}`);
  });

  test("it stops turning toward its target once drawn back, at least 0.25 s before it goes live", () => {
    const fight = fightWith([kobold()]);
    while (!swingOf(fight) || swingOf(fight)!.step < swingOf(fight)!.driveAt) fight.step([input({})]);
    const s = swingOf(fight)!, yaw = fight.world.require(fight.enemies[0]!, Enemy).yaw;
    assert.ok((s.liveAt - s.driveAt) * FIXED_DT >= 0.25);
    // The player walks off sideways; it keeps its aim.
    for (let i = 0; i < 20; i++) fight.step([input({ moveX: 1 })]);
    assert.equal(fight.world.require(fight.enemies[0]!, Enemy).yaw, yaw);
  });

  test("a group never has two danger moves under way at once", () => {
    const fight = fightWith([kobold({ cooldown: 0 }), kobold({ cooldown: 0 }), kobold({ cooldown: 0 })], 1.8);
    let most = 0, any = 0;
    for (let i = 0; i < 60 * 12; i++) {
      fight.step([input({})]);
      const n = fight.enemies.filter((_, k) => swingOf(fight, k)?.move).length;
      most = Math.max(most, n);
      any += n;
    }
    assert.ok(any > 0, "someone used one");
    assert.equal(most, 1);
  });

  test("never as an answer to a staggered target", () => {
    const fight = fightWith([kobold()]);
    const p = fight.world.require(fight.players[0]!, Player), h = fight.world.require(fight.players[0]!, Health);
    for (let i = 0; i < 60; i++) {
      p.action = "stagger";
      h.hitstun = 1;
      fight.step([input({})]);
      assert.equal(swingOf(fight)?.move ?? null, null);
    }
  });

  test("used now and then: not again until its cooldown has run", () => {
    const fight = fightWith([kobold({ cooldown: 6 })]);
    const starts: number[] = [];
    let was = false;
    for (let i = 0; i < 60 * 10; i++) {
      fight.step([input({})]);
      const now = !!swingOf(fight)?.move;
      if (now && !was) starts.push(fight.steps);
      was = now;
    }
    assert.ok(starts.length >= 1);
    for (let k = 1; k < starts.length; k++) assert.ok((starts[k]! - starts[k - 1]!) * FIXED_DT >= 6);
  });
});

const GORE: WindupDangerDef = { windup: 1.4, damageFactor: 1.6, missOpenTime: 0.9, chance: 1, cooldown: 99, firstDelay: 0 };
const goring = (over: Partial<WindupDangerDef> = {}): EnemyDef => ({
  ...BOAR, maxHp: 10_000, attacks: { charge: { ...BOAR.attacks.charge!, firstDelay: 0, danger: { ...GORE, ...over } } },
});

describe("the boar's danger rush", () => {
  const rushAt = (def: EnemyDef, script: (s: number) => Parameters<typeof input>[0] = () => ({})) => {
    const fight = new Fight({
      arena: ARENA, players: [player({ x: 0, y: 0.05, z: -4 }, { stats: { ...STATS, maxHp: 100_000 } as never })],
      enemies: [enemy(def, { x: 0, y: 0.05, z: 4 })],
    });
    const events: FightEvent[] = [];
    for (let i = 0; i < 60 * 4; i++) { fight.step([input({ locked: 0, aimZ: 1, ...script(i) })]); events.push(...fight.events); }
    return { fight, events };
  };

  test("its wind-up is the longer one, and no block stops it", () => {
    const { fight, events } = rushAt(goring(), () => ({ block: true }));
    assert.ok(events.some((e) => e.type === "hit" && e.by === fight.enemies[0]));
    assert.ok(!events.some((e) => e.type === "block"));
    const plain = rushAt({ ...BOAR, attacks: { charge: { ...BOAR.attacks.charge!, firstDelay: 0 } } },
      () => ({ block: true }));
    assert.ok(plain.events.some((e) => e.type === "block"), "a plain rush is blocked (a control)");
  });

  test("a well-timed sideways dodge gets out of its path, and it stays open 1.1 s or more after it passes", () => {
    for (const arena of [ARENA, { ...ARENA, radius: 30 }]) {
      const fight = new Fight({
        arena, players: [player({ x: 0, y: 0.05, z: -4 })], enemies: [enemy(goring(), { x: 0, y: 0.05, z: 4 })],
      });
      const p = fight.world.require(fight.players[0]!, Body).pos, b = fight.world.require(fight.enemies[0]!, Body).pos;
      const boar = fight.world.require(fight.enemies[0]!, Enemy);
      let dodged = false, passedAt = -1, openUntil = -1, hit = false;
      for (let i = 0; i < 60 * 6; i++) {
        const close = boar.state === "charge" && Math.hypot(b.x - p.x, b.z - p.z) < 3.2;
        const dodge = close && !dodged;
        if (dodge) dodged = true;
        fight.step([input({ locked: 0, aimZ: 1, moveX: dodge ? 1 : 0, dodge })]);
        hit ||= fight.events.some((e) => e.type === "hit" && e.by === fight.enemies[0]);
        if (dodged && passedAt < 0 && b.z < p.z) passedAt = fight.steps;
        if (passedAt > 0 && openUntil < 0 && boar.state === "approach") openUntil = fight.steps;
      }
      assert.ok(dodged && !hit, `arena ${arena.radius}: dodged ${dodged}, hit ${hit}`);
      const open = (openUntil - passedAt) * FIXED_DT;
      assert.ok(passedAt > 0 && open >= 1.1, `arena ${arena.radius}: open ${open.toFixed(2)} s`);
    }
  });
});

describe("the lurker's danger slam", () => {
  const SLAM_DANGER: WindupDangerDef = {
    windup: 1.7, damageFactor: 1.5, missOpenTime: 0.8, chance: 1, cooldown: 99, firstDelay: 0,
  };
  const crushing: EnemyDef = { ...LURKER, maxHp: 10_000, attacks: { slam: slam({ firstDelay: 0, danger: SLAM_DANGER }) } };
  const lurkerFight = (def: EnemyDef) => new Fight({
    arena: ARENA, players: [player({ x: 0, y: 0.05, z: 0 }, { stats: { ...STATS, maxHp: 100_000 } as never })],
    enemies: [enemy(def, { x: 0, y: 0.05, z: 2.2 })],
  });

  test("its longer wind-up, and no block stops it (a plain slam is blocked: a control)", () => {
    for (const [def, blocked] of [[crushing, false], [{ ...LURKER, attacks: { slam: slam({ firstDelay: 0 }) } }, true]] as const) {
      const fight = lurkerFight(def), events: FightEvent[] = [];
      let wound = 0;
      for (let i = 0; i < 60 * 3; i++) {
        fight.step([input({ block: true, aimZ: 1, locked: 0 })]);
        events.push(...fight.events);
        if (fight.world.require(fight.enemies[0]!, Enemy).state === "slamWindup") wound++;
      }
      assert.equal(events.some((e) => e.type === "block"), blocked);
      if (!blocked) {
        assert.ok(events.some((e) => e.type === "hit" && e.by === fight.enemies[0]));
        assert.ok(wound * FIXED_DT >= SLAM_DANGER.windup - 0.05, `${wound * FIXED_DT}`);
      }
    }
  });

  test("a miss leaves it open longer than a plain slam's miss", () => {
    const openAfterMiss = (def: EnemyDef) => {
      const fight = lurkerFight(def), lurker = fight.world.require(fight.enemies[0]!, Enemy);
      let open = 0;
      for (let i = 0; i < 60 * 5; i++) {
        // Back off out of reach once it winds up.
        fight.step([input({ moveZ: lurker.state === "slamWindup" ? -1 : 0, aimZ: 1, locked: 0 })]);
        if (lurker.state === "slamRecover") open++;
        if (open > 0 && lurker.state !== "slamRecover") break;
      }
      return open * FIXED_DT;
    };
    const plain = openAfterMiss({ ...LURKER, attacks: { slam: slam({ firstDelay: 0 }) } });
    const danger = openAfterMiss(crushing);
    assert.ok(danger >= plain + SLAM_DANGER.missOpenTime - 0.05, `${danger} vs ${plain}`);
  });
});
