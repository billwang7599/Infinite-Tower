import assert from "node:assert/strict";
import { before, describe, test } from "node:test";
import { Health, Player, PLAYER, Stamina, type Vec3 } from "@infinite-tower/shared";
import { Fight, initPhysics } from "@infinite-tower/shared/fight";
import { ARENA, BITER, BOAR, bodyOf, enemy, flatDist, input, player, RAM, run, STATUE } from "../fixtures.js";

before(() => initPhysics());

/** Closest a player's and a foe's centres come on the ground before they touch, and a hair for the physics' skin. */
const TOUCH_DIST = PLAYER.radius + STATUE.radius;
const FOE_TOUCH = 2 * STATUE.radius;
const SKIN = 0.03;
const WATCH_STEPS = 60;

/** Deepest (m) the player's body went into any live foe's while `fight` ran `steps` steps of `next`. */
function deepestInside(fight: Fight, steps: number, next = () => input({})): number {
  const me = fight.players[0]!;
  let deepest = 0;
  for (let step = 0; step < steps; step++) {
    fight.step([next()]);
    // Every test foe here has the statue's radius.
    for (const foe of fight.enemies) {
      deepest = Math.max(deepest, TOUCH_DIST - flatDist(bodyOf(fight, me).pos, bodyOf(fight, foe).pos));
    }
  }
  return deepest;
}

describe("a foe shoved by its packmate is shoved along the player, never into them", () => {
  test("a foe rushing into one touching a still player doesn't drive it inside the player", () => {
    const rusher = { ...RAM, attacks: { lunge: { ...RAM.attacks.lunge!, triggerDist: 6 } } };
    const frontZ = TOUCH_DIST + 0.05;
    const fight = new Fight({
      arena: ARENA, players: [player({ x: 0, y: 0.05, z: 0 })],
      enemies: [enemy(STATUE, { x: 0, y: 0.05, z: frontZ }), enemy(rusher, { x: 0, y: 0.05, z: frontZ + FOE_TOUCH + 0.1 })],
    });
    const deepest = deepestInside(fight, WATCH_STEPS);
    assert.ok(deepest < SKIN, `the shoved foe went ${deepest.toFixed(3)} m into the player`);
  });

  test("the player is still shoved along by the pair, not left standing while they stop", () => {
    const rusher = { ...RAM, attacks: { lunge: { ...RAM.attacks.lunge!, triggerDist: 6 } } };
    const frontZ = TOUCH_DIST + 0.05;
    const fight = new Fight({
      arena: ARENA, players: [player({ x: 0, y: 0.05, z: 0 })],
      enemies: [enemy(STATUE, { x: 0, y: 0.05, z: frontZ }), enemy(rusher, { x: 0, y: 0.05, z: frontZ + FOE_TOUCH + 0.1 })],
    });
    run(fight, 1);
    const [front, back] = fight.enemies.map((e) => bodyOf(fight, e).pos) as [Vec3, Vec3];
    assert.ok(flatDist(front, back) > FOE_TOUCH - SKIN, `the foes stay apart (${flatDist(front, back)})`);
    assert.ok(bodyOf(fight, fight.players[0]!).pos.z < -0.2, `shoved back (z ${bodyOf(fight, fight.players[0]!).pos.z})`);
  });
});

describe("a staggered player's own knockback stops at a foe's body (agents' pick), as a dodge does", () => {
  test("knocked back reeling into a foe behind, the player stops at its body", () => {
    const behindZ = -(TOUCH_DIST + 0.3);
    const fight = new Fight({
      arena: ARENA, players: [player({ x: 0, y: 0.05, z: 0 })], enemies: [enemy(STATUE, { x: 0, y: 0.05, z: behindZ })],
    });
    const me = fight.players[0]!;
    run(fight, 0.2);
    fight.world.require(me, Health).hitstun = 0.8;
    fight.world.require(me, Player).action = "stagger";
    bodyOf(fight, me).vel.z = -10;
    const deepest = deepestInside(fight, WATCH_STEPS);
    assert.ok(deepest < SKIN, `went ${deepest.toFixed(3)} m into the foe behind`);
    assert.ok(bodyOf(fight, me).pos.z > behindZ, "stayed on its near side");
  });

  test("a guard broken by one foe with another behind: the knockback doesn't carry the player inside it", () => {
    const behindZ = -(TOUCH_DIST + 0.15);
    const fight = new Fight({
      arena: ARENA, players: [player({ x: 0, y: 0.05, z: 0 })],
      enemies: [enemy(BITER, { x: 0, y: 0.05, z: 2 }), enemy(STATUE, { x: 0, y: 0.05, z: behindZ })],
    });
    const me = fight.players[0]!;
    run(fight, 0.1, () => input({ block: true, locked: 0 }));
    fight.world.require(me, Stamina).value = 0.5;
    let broke = false;
    let deepest = 0;
    for (let step = 0; step < 90; step++) {
      fight.step([input({ block: true, locked: 0 })]);
      broke ||= fight.events.some((e) => e.type === "block" && e.broken);
      deepest = Math.max(deepest, TOUCH_DIST - flatDist(bodyOf(fight, me).pos, bodyOf(fight, fight.enemies[1]!).pos));
    }
    assert.ok(broke, "the guard broke");
    assert.ok(deepest < SKIN, `went ${deepest.toFixed(3)} m into the foe behind`);
  });
});

describe("a walking foe stops at a staggered player's body too (agents' pick), as a rush does", () => {
  /** Walks like the boar but never attacks, so only its ordinary walk moves it. */
  const WALKER = { ...BOAR, attacks: {} };
  /** Where a player stands with their back to the wall: a reeling player there can't be carried along. */
  const AT_WALL_Z = -(ARENA.radius - PLAYER.radius - 0.05);
  /**
   * A walker just outside touch of the player, with a statue close behind it: the pack's spacing walks it toward the
   * player, whatever its approach wants.
   */
  const crowded = (playerZ = AT_WALL_Z) => {
    const walkerZ = playerZ + TOUCH_DIST + 0.3;
    return new Fight({
      arena: ARENA, players: [player({ x: 0, y: 0.05, z: playerZ })],
      enemies: [enemy(WALKER, { x: 0, y: 0.05, z: walkerZ }), enemy(STATUE, { x: 0, y: 0.05, z: walkerZ + FOE_TOUCH + 0.2 })],
    });
  };
  const reel = (fight: Fight) => {
    const me = fight.players[0]!;
    fight.world.require(me, Health).hitstun = 0.8;
    fight.world.require(me, Player).action = "stagger";
  };

  test("crowded toward a reeling player at the wall, the walker stops at their body instead of walking in", () => {
    const fight = crowded();
    let deepest = 0;
    for (let step = 0; step < WATCH_STEPS; step++) {
      reel(fight);
      deepest = Math.max(deepest, deepestInside(fight, 1));
    }
    assert.ok(deepest < SKIN, `the walker went ${deepest.toFixed(3)} m into the staggered player`);
  });

  test("in the open, a standing player is still shoved along by the walker, as before", () => {
    const fight = crowded(0);
    run(fight, 1);
    assert.ok(bodyOf(fight, fight.players[0]!).pos.z < -0.1, `shoved back (z ${bodyOf(fight, fight.players[0]!).pos.z})`);
  });

  test("a dodging player is still passed through", () => {
    const fight = crowded();
    const me = fight.players[0]!;
    let deepest = 0;
    for (let step = 0; step < WATCH_STEPS; step++) {
      fight.world.require(me, Player).action = "dodge";
      bodyOf(fight, me).vel.x = bodyOf(fight, me).vel.z = 0;
      deepest = Math.max(deepest, deepestInside(fight, 1));
    }
    assert.ok(deepest > SKIN, `the walker stayed out of the dodging player (${deepest.toFixed(3)} m)`);
  });
});

describe("a packmate's shove never pushes a foe into a staggered player (agents' pick): their body holds like the wall", () => {
  const rusher = { ...RAM, attacks: { lunge: { ...RAM.attacks.lunge!, triggerDist: 6 } } };
  /** A statue touching the player, a rusher close behind it charging through it toward the player. */
  const shoved = (playerZ: number) => {
    const frontZ = playerZ + TOUCH_DIST + 0.05;
    return new Fight({
      arena: ARENA, players: [player({ x: 0, y: 0.05, z: playerZ })],
      enemies: [enemy(STATUE, { x: 0, y: 0.05, z: frontZ }), enemy(rusher, { x: 0, y: 0.05, z: frontZ + FOE_TOUCH + 0.1 })],
    });
  };
  const watchReeling = (fight: Fight) => {
    const me = fight.players[0]!;
    let deepest = 0;
    for (let step = 0; step < WATCH_STEPS; step++) {
      fight.world.require(me, Health).hitstun = 0.8;
      fight.world.require(me, Player).action = "stagger";
      bodyOf(fight, me).vel.x = bodyOf(fight, me).vel.z = 0;
      deepest = Math.max(deepest, deepestInside(fight, 1));
    }
    return deepest;
  };

  test("at the wall, the rusher's shove doesn't drive the foe in front into the reeling player", () => {
    const deepest = watchReeling(shoved(-(ARENA.radius - PLAYER.radius - 0.05)));
    assert.ok(deepest < SKIN, `the shoved foe went ${deepest.toFixed(3)} m into the staggered player`);
  });

  test("in the open too, and the two foes still end apart", () => {
    const fight = shoved(0);
    const deepest = watchReeling(fight);
    assert.ok(deepest < SKIN, `the shoved foe went ${deepest.toFixed(3)} m into the staggered player`);
    const [front, back] = fight.enemies.map((e) => bodyOf(fight, e).pos) as [Vec3, Vec3];
    assert.ok(flatDist(front, back) > FOE_TOUCH - SKIN, `the foes stay apart (${flatDist(front, back)})`);
  });
});
