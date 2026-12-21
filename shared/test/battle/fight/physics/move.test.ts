import assert from "node:assert/strict";
import { before, describe, test } from "node:test";
import { FIXED_DT, Health, Player, PLAYER, type Vec3 } from "@infinite-tower/shared";
import { Fight, initPhysics, SEPARATION_SPEED } from "@infinite-tower/shared/fight";
import { roomAhead } from "../../../../src/battle/fight/physics/room.js";
import {
  ARENA, BITER, bodyOf, duel, enemy, flatDist, flatRadius, input, player, RAM, run, STATUE,
} from "../fixtures.js";

before(() => initPhysics());

/** Closest two fighters' centers come on the ground before they touch (and a hair for the physics' skin). */
const TOUCH_DIST = PLAYER.radius + STATUE.radius;
const SKIN = 0.03;

describe("gravity and the floor", () => {
  test("a player dropped from high up falls, lands on the floor and is grounded", () => {
    const fight = new Fight({ arena: ARENA, players: [player({ x: 0, y: 3, z: 0 })], enemies: [] });
    const me = fight.players[0]!;
    run(fight, 0.3);
    assert.equal(fight.world.require(me, Player).grounded, false, "still falling after 0.3 s");
    assert.ok(bodyOf(fight, me).pos.y < 3, "it fell");
    run(fight, 1);
    const body = bodyOf(fight, me);
    assert.equal(fight.world.require(me, Player).grounded, true);
    assert.ok(Math.abs(body.pos.y - PLAYER.height / 2) < SKIN, `feet on the floor (center at ${body.pos.y})`);
    assert.ok(Math.abs(body.vel.y) < 0.5, "not falling any more");
  });

  test("a jump leaves the ground and comes back down onto it", () => {
    const fight = new Fight({ arena: ARENA, players: [player({ x: 0, y: 0.05, z: 0 })], enemies: [] });
    const me = fight.players[0]!;
    run(fight, 0.3);
    run(fight, 0.2, () => input({ jump: true }));
    assert.equal(fight.world.require(me, Player).grounded, false);
    assert.ok(bodyOf(fight, me).pos.y > PLAYER.height / 2 + 0.5, "in the air");
    run(fight, 1.5);
    assert.equal(fight.world.require(me, Player).grounded, true);
  });
});

describe("the arena's wall", () => {
  test("running and dodging outward every way, the player stays inside the ring", () => {
    const fight = new Fight({ arena: ARENA, players: [player({ x: 0, y: 0.05, z: 0 })], enemies: [] });
    const me = fight.players[0]!;
    let farthest = 0;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2, moveX = Math.sin(a), moveZ = Math.cos(a);
      for (let step = 0; step < 150; step++) {
        fight.step([input({ moveX, moveZ, dodge: step % 40 === 0 })]);
        farthest = Math.max(farthest, flatRadius(bodyOf(fight, me).pos));
      }
    }
    assert.ok(farthest > ARENA.radius - PLAYER.radius - 0.3, `reached the wall (${farthest})`);
    assert.ok(farthest < ARENA.radius - PLAYER.radius + SKIN, `never went through it (${farthest})`);
  });

  test("a boar ramming the player into the wall: both stay inside, and the boar doesn't go through the player", () => {
    const fight = duel(RAM, { x: 0, y: 0.05, z: ARENA.radius - 1.5 }, { x: 0, y: 0.05, z: ARENA.radius - 4 }, 0);
    const [me, ram] = [fight.players[0]!, fight.enemies[0]!];
    let closest = Infinity;
    for (let step = 0; step < 90; step++) {
      fight.step([input({})]);
      const p = bodyOf(fight, me).pos, r = bodyOf(fight, ram).pos;
      assert.ok(flatRadius(p) < ARENA.radius - PLAYER.radius + SKIN, `the player stays inside (step ${step})`);
      assert.ok(flatRadius(r) < ARENA.radius - RAM.radius + SKIN, `the boar stays inside (step ${step})`);
      closest = Math.min(closest, flatDist(p, r));
    }
    assert.ok(closest > TOUCH_DIST - SKIN, `pinned, not run through (closest ${closest})`);
  });
});

describe("bumping into enemies", () => {
  test("a lunging boar stops at the player's body (agents' pick): no shove, and it never ends up inside", () => {
    const fight = duel(RAM, { x: 0, y: 0.05, z: 0.5 }, { x: 0, y: 0.05, z: 3 });
    const [me, ram] = [fight.players[0]!, fight.enemies[0]!];
    const start = { ...bodyOf(fight, me).pos };
    let closest = Infinity;
    for (let step = 0; step < 90; step++) {
      fight.step([input({})]);
      closest = Math.min(closest, flatDist(bodyOf(fight, me).pos, bodyOf(fight, ram).pos));
    }
    assert.ok(flatDist(bodyOf(fight, me).pos, start) < 0.01, `not shoved (z ${bodyOf(fight, me).pos.z})`);
    assert.ok(closest > TOUCH_DIST - SKIN, `never inside the boar (closest ${closest})`);
    assert.ok(closest < TOUCH_DIST + 0.1, `came up to the body (closest ${closest})`);
  });

  test("the player can't push the boar: walking into it stops at its side and it doesn't budge", () => {
    const fight = duel(STATUE, { x: 0, y: 0.05, z: 0 }, { x: 0, y: 0.05, z: 2.5 });
    const [me, statue] = [fight.players[0]!, fight.enemies[0]!];
    run(fight, 0.2);
    const before = { ...bodyOf(fight, statue).pos };
    run(fight, 2, () => input({ moveZ: 1 }));
    assert.deepEqual(bodyOf(fight, statue).pos, before);
    const gap = flatDist(bodyOf(fight, me).pos, before);
    assert.ok(gap > TOUCH_DIST - SKIN && gap < TOUCH_DIST + 0.1, `stopped against it (${gap} apart)`);
  });

  test("a lunging boar stops at a player in hitstun as at a standing one (agents' pick): never ends up inside them", () => {
    const ram = (hitstun: number) => {
      const fight = duel(RAM, { x: 0, y: 0.05, z: 0.5 }, { x: 0, y: 0.05, z: 3 });
      const me = fight.players[0]!, start = { ...bodyOf(fight, me).pos };
      fight.world.require(me, Health).hitstun = hitstun;
      let closest = Infinity;
      for (let step = 0; step < 90; step++) {
        fight.step([input({})]);
        closest = Math.min(closest, flatDist(bodyOf(fight, me).pos, bodyOf(fight, fight.enemies[0]!).pos));
      }
      return { closest, moved: flatDist(bodyOf(fight, me).pos, start), end: bodyOf(fight, fight.enemies[0]!).pos };
    };
    const reeling = ram(3), standing = ram(0);
    assert.ok(reeling.closest > TOUCH_DIST - SKIN, `never inside them (closest ${reeling.closest})`);
    assert.ok(reeling.moved < 0.01, `not shoved (moved ${reeling.moved})`);
    assert.ok(Math.abs(reeling.end.z - standing.end.z) < 0.01, `stopped where it stops at a standing one (z ${reeling.end.z} against ${standing.end.z})`);
  });

  test("a rush has room right through a dodging player, but stops short of a standing or reeling one", () => {
    const fight = duel(STATUE, { x: 0, y: 0.05, z: 0 }, { x: 0, y: 0.05, z: 2 });
    const me = fight.players[0]!, ram = fight.enemies[0]!, toward = { x: 0, z: -1 };
    run(fight, 0.2);
    const room = () => roomAhead(fight.physics, fight.world, ram, toward, 5);
    const gap = 2 - TOUCH_DIST;
    assert.ok(Math.abs(room() - gap) < 0.1, `standing: stops at the body (${room()} of ${gap})`);
    fight.world.require(me, Health).hitstun = 1;
    assert.ok(Math.abs(room() - gap) < 0.1, `reeling: stops at the body (${room()} of ${gap})`);
    fight.world.require(me, Health).hitstun = 0;
    fight.world.require(me, Player).action = "dodge";
    assert.equal(room(), Infinity, "dodging: nothing to stop at");
  });

  test("dodging into the boar stops at its body (agents' pick): no passing through it", () => {
    const fight = duel(STATUE, { x: 0, y: 0.05, z: 0 }, { x: 0, y: 0.05, z: 1.4 + TOUCH_DIST });
    const [me, statue] = [fight.players[0]!, fight.enemies[0]!];
    run(fight, 0.2);
    let closest = Infinity;
    run(fight, 0.6, (step) => {
      closest = Math.min(closest, flatDist(bodyOf(fight, me).pos, bodyOf(fight, statue).pos));
      return input({ moveZ: 1, dodge: step === 0 });
    });
    assert.ok(closest > TOUCH_DIST - SKIN, `never inside it (closest ${closest})`);
    assert.ok(bodyOf(fight, me).pos.z < bodyOf(fight, statue).pos.z, "stayed on its near side");
  });

  test("dodging, the player is still no body to a boar rushing them: it passes in, not shoving them", () => {
    const fight = duel(RAM, { x: 0, y: 0.05, z: 0.5 }, { x: 0, y: 0.05, z: 3 });
    const me = fight.players[0]!;
    run(fight, 0.1);
    const before = { ...bodyOf(fight, me).pos };
    run(fight, 0.3, (step) => input({ moveX: 1, dodge: step === 0 }));
    assert.ok(Math.abs(bodyOf(fight, me).pos.z - before.z) < 0.05, `not shoved along z (${bodyOf(fight, me).pos.z})`);
  });

  test("a dodge that ends inside the boar pops the player out beside it, without flinging them", () => {
    const fight = duel(STATUE, { x: 0, y: 0.05, z: 0 }, { x: 0, y: 0.05, z: 3.2 });
    const me = fight.players[0]!;
    run(fight, 0.2);
    run(fight, 1.5, (step) => input({ moveZ: step === 0 ? 1 : 0, dodge: step === 0 }));
    const gap = flatDist(bodyOf(fight, me).pos, bodyOf(fight, fight.enemies[0]!).pos);
    assert.ok(gap > TOUCH_DIST - SKIN && gap < TOUCH_DIST + 0.5, `beside it (${gap} apart)`);
  });

  test("a stagger that ends inside the boar eases the player out at a capped speed, never in one jump (agents' pick)", () => {
    const fight = duel(STATUE, { x: 0, y: 0.05, z: 0 }, { x: 0, y: 0.05, z: 0.3 });
    const me = fight.players[0]!;
    fight.world.require(me, Health).hitstun = 0.3;
    run(fight, 0.3);
    const statue = { ...bodyOf(fight, fight.enemies[0]!).pos }, mine = { ...bodyOf(fight, me).pos };
    assert.ok(flatDist(mine, statue) < TOUCH_DIST - 0.3, "still well inside when the stagger ends");
    let biggest = 0;
    for (let step = 0; step < 90; step++) {
      const before = { ...bodyOf(fight, me).pos };
      fight.step([input({})]);
      biggest = Math.max(biggest, flatDist(bodyOf(fight, me).pos, before));
    }
    const cap = SEPARATION_SPEED * FIXED_DT;
    assert.ok(biggest <= cap + 1e-6, `moved at most ${cap.toFixed(4)} m a step (most ${biggest.toFixed(4)})`);
    const gap = flatDist(bodyOf(fight, me).pos, bodyOf(fight, fight.enemies[0]!).pos);
    assert.ok(gap > TOUCH_DIST - SKIN, `out of it in the end (${gap} apart)`);
    const gave = flatDist(bodyOf(fight, fight.enemies[0]!).pos, statue), went = flatDist(bodyOf(fight, me).pos, mine);
    assert.ok(Math.abs(gave - went) < 0.05, `the two took half the way each (boar ${gave}, player ${went})`);
  });

  test("a dead enemy is no obstacle: the player walks straight through where it lies", () => {
    const fight = duel(STATUE, { x: 0, y: 0.05, z: 0 }, { x: 0, y: 0.05, z: 1.6 });
    const me = fight.players[0]!;
    run(fight, 0.2);
    fight.world.require(fight.enemies[0]!, Health).hp = 0;
    run(fight, 1.5, () => input({ moveZ: 1 }));
    const z = bodyOf(fight, me).pos.z;
    assert.ok(z > 1.6 + TOUCH_DIST, `came out the other side (z ${z})`);
  });

  for (const [what, setUp] of [
    ["staggered (in hitstun)", (h: { hitstun: number; hp: number }) => { h.hitstun = 2; }],
    ["dead", (h: { hitstun: number; hp: number }) => { h.hp = 0; }],
  ] as const) {
    test(`${what}, the player slides through the boar`, () => {
      const fight = duel(STATUE, { x: 0, y: 0.05, z: 0 }, { x: 0, y: 0.05, z: 1.6 });
      const me = fight.players[0]!;
      run(fight, 0.2);
      setUp(fight.world.require(me, Health));
      bodyOf(fight, me).vel.z = 10;
      run(fight, 1);
      assert.ok(bodyOf(fight, me).pos.z > 1.6, `slid past the boar's middle (z ${bodyOf(fight, me).pos.z})`);
    });
  }
});

describe("every fighter has a body: allies can't overlap and shove each other", () => {
  const FOE_TOUCH = 2 * STATUE.radius;
  const ALLY_TOUCH = 2 * PLAYER.radius;
  const FAR_FOE = enemy(STATUE, { x: 0, y: 0.05, z: -6 });

  test("two foes spawned inside each other are pushed apart evenly, to where they touch", () => {
    const fight = new Fight({
      arena: ARENA, players: [player({ x: 0, y: 0.05, z: -5 })],
      enemies: [enemy(STATUE, { x: -0.5, y: 0.05, z: 3 }), enemy(STATUE, { x: 0.5, y: 0.05, z: 3 })],
    });
    run(fight, 0.5);
    const [a, b] = fight.enemies.map((e) => bodyOf(fight, e).pos) as [Vec3, Vec3];
    assert.ok(flatDist(a, b) > FOE_TOUCH - SKIN, `apart (${flatDist(a, b)})`);
    assert.ok(Math.abs(a.x + b.x) < 0.01, `each moved as far (${a.x}, ${b.x})`);
  });

  test("a foe rushing into another shoves it along, and never ends up inside it", () => {
    const rusher = { ...RAM, attacks: { lunge: { ...RAM.attacks.lunge!, triggerDist: 6 } } };
    const fight = new Fight({
      arena: ARENA, players: [player({ x: 0, y: 0.05, z: -2 })],
      enemies: [enemy(STATUE, { x: 0, y: 0.05, z: 1 }), enemy(rusher, { x: 0, y: 0.05, z: 1 + FOE_TOUCH + 0.1 })],
    });
    const [standing, rushing] = fight.enemies as [number, number];
    let closest = Infinity;
    for (let step = 0; step < 40; step++) {
      fight.step([input({})]);
      closest = Math.min(closest, flatDist(bodyOf(fight, standing).pos, bodyOf(fight, rushing).pos));
    }
    assert.ok(bodyOf(fight, standing).pos.z < 0.7, `shoved toward the player (z ${bodyOf(fight, standing).pos.z})`);
    assert.ok(closest > FOE_TOUCH - SKIN, `never inside it (closest ${closest})`);
  });

  test("a fast pack crowding a player against the wall never overlaps", () => {
    const chaser = { ...BITER, walkSpeed: 6 };
    const wallZ = -(ARENA.radius - PLAYER.radius - 0.02);
    const fight = new Fight({
      arena: ARENA, players: [player({ x: 0, y: 0.05, z: wallZ })],
      enemies: [-1.5, 0, 1.5].flatMap((x) => [4, 6].map((ahead) => enemy(chaser, { x, y: 0.05, z: wallZ + ahead }))),
    });
    let closest = Infinity;
    for (let step = 0; step < 180; step++) {
      fight.step([input({})]);
      const pos = fight.enemies.map((e) => bodyOf(fight, e).pos);
      for (let i = 0; i < pos.length; i++) {
        for (let j = i + 1; j < pos.length; j++) closest = Math.min(closest, flatDist(pos[i]!, pos[j]!));
      }
    }
    assert.ok(closest > FOE_TOUCH - SKIN, `no two foes overlap (closest ${closest})`);
  });

  test("a pack of foes closing in on the player never overlaps", () => {
    const chaser = { ...BITER, walkSpeed: 3 };
    const at = (i: number) => ({ x: (i - 2) * 1.9, y: 0.05, z: 5 });
    const fight = new Fight({
      arena: ARENA, players: [player({ x: 0, y: 0.05, z: 0 })],
      enemies: [0, 1, 2, 3, 4].map((i) => enemy(chaser, at(i))),
    });
    let closest = Infinity;
    for (let step = 0; step < 150; step++) {
      fight.step([input({})]);
      const pos = fight.enemies.map((e) => bodyOf(fight, e).pos);
      for (let i = 0; i < pos.length; i++) {
        for (let j = i + 1; j < pos.length; j++) closest = Math.min(closest, flatDist(pos[i]!, pos[j]!));
      }
    }
    assert.ok(closest > FOE_TOUCH - SKIN, `no two foes overlap (closest ${closest})`);
  });

  test("a dead foe is no obstacle to the others", () => {
    const fight = new Fight({
      arena: ARENA, players: [player({ x: 0, y: 0.05, z: -5 })],
      enemies: [enemy(STATUE, { x: -0.5, y: 0.05, z: 3 }), enemy(STATUE, { x: 0.5, y: 0.05, z: 3 })],
    });
    fight.world.require(fight.enemies[0]!, Health).hp = 0;
    run(fight, 0.5);
    assert.ok(Math.abs(bodyOf(fight, fight.enemies[1]!).pos.x - 0.5) < 0.01, "the live one stayed put");
  });

  test("two players spawned inside each other are pushed apart", () => {
    const fight = new Fight({
      arena: ARENA, enemies: [FAR_FOE],
      players: [player({ x: -0.1, y: 0.05, z: 0 }), player({ x: 0.1, y: 0.05, z: 0 })],
    });
    for (let step = 0; step < 30; step++) fight.step([input({}), input({})]);
    const [a, b] = fight.players.map((e) => bodyOf(fight, e).pos) as [Vec3, Vec3];
    assert.ok(flatDist(a, b) > ALLY_TOUCH - SKIN, `apart (${flatDist(a, b)})`);
  });

  test("a player walking into an ally shoves them along, and never ends up inside them", () => {
    const fight = new Fight({
      arena: ARENA, players: [player({ x: 0, y: 0.05, z: 0 }), player({ x: 0, y: 0.05, z: ALLY_TOUCH + 0.1 })],
      enemies: [FAR_FOE],
    });
    const [me, ally] = fight.players as [number, number];
    for (let step = 0; step < 10; step++) fight.step([input({}), input({})]);
    const start = bodyOf(fight, ally).pos.z;
    let closest = Infinity;
    for (let step = 0; step < 60; step++) {
      fight.step([input({ moveZ: 1 }), input({})]);
      closest = Math.min(closest, flatDist(bodyOf(fight, me).pos, bodyOf(fight, ally).pos));
    }
    assert.ok(bodyOf(fight, ally).pos.z > start + 0.5, `shoved (from z ${start} to ${bodyOf(fight, ally).pos.z})`);
    assert.ok(closest > ALLY_TOUCH - SKIN, `never inside them (closest ${closest})`);
  });
});
