import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { faceToward, FIXED_DT, START_HEADING, stepWalker, type Entity } from "@infinite-tower/shared";
import { Overworld } from "../../../src/core/overworld/overworld.js";
import type { WorldDef } from "../../../src/core/world/world.js";
import { TEST_CHARACTER, TEST_REGION, TEST_WORLD, testWorld } from "../../fixtures/world.js";
import { actors } from "./helpers.js";
import { testRandom } from "../../fixtures/random.js";

/** No actors, so nothing can start a fight while the player walks. */
const EMPTY_WORLD: WorldDef = testWorld({ spawns: [] });

function overworldIn(map: WorldDef = EMPTY_WORLD): { overworld: Overworld; me: Entity } {
  const overworld = new Overworld(map);
  return { overworld, me: overworld.join(TEST_CHARACTER, () => assert.fail("no encounter expected")) };
}

function sendInputs({ overworld, me }: { overworld: Overworld; me: Entity }, count: number, firstSeq = 1): void {
  for (let i = 0; i < count; i++) overworld.input(me, firstSeq + i, 1, 0);
}

function stepTicks(overworld: Overworld, ticks: number): void {
  for (let i = 0; i < ticks; i++) overworld.step(FIXED_DT);
}

describe("Overworld walking", () => {
  test("an input moves the player the way the shared walking rules do, and is acked", () => {
    const { overworld, me } = overworldIn();
    const expected = { ...TEST_REGION.spawn };
    stepWalker(EMPTY_WORLD.layout, expected, { moveX: 1, moveZ: -1 }, FIXED_DT);

    overworld.input(me, 1, 1, -1);
    overworld.step(FIXED_DT);

    assert.deepEqual(overworld.playerPos(me), expected);
    assert.equal(overworld.playerData(me).ack, 1);
  });

  test("a straight step covers playerSpeed * FIXED_DT", () => {
    const { overworld, me } = overworldIn();
    overworld.input(me, 1, 1, 0);
    overworld.step(FIXED_DT);
    const moved = overworld.playerPos(me).x - TEST_REGION.spawn.x;
    assert.ok(Math.abs(moved - EMPTY_WORLD.layout.playerSpeed * FIXED_DT) < 1e-9);
  });

  test("older and repeated seqs are ignored", () => {
    const { overworld, me } = overworldIn();
    overworld.input(me, 5, 1, 0);
    overworld.input(me, 5, 1, 0);
    overworld.input(me, 3, 1, 0);
    stepTicks(overworld, 5);
    assert.equal(overworld.playerData(me).ack, 5);
    const oneStep = EMPTY_WORLD.layout.playerSpeed * FIXED_DT;
    assert.ok(Math.abs(overworld.playerPos(me).x - (TEST_REGION.spawn.x + oneStep)) < 1e-9);
  });

  test("one input is simulated per tick", () => {
    const { overworld, me } = overworldIn();
    sendInputs({ overworld, me }, 100);
    stepTicks(overworld, 10);
    assert.equal(overworld.playerData(me).ack, 10);
  });

  test("after a stall it catches up several inputs in a tick, but not a whole backlog", () => {
    const { overworld, me } = overworldIn();
    stepTicks(overworld, 60);
    sendInputs({ overworld, me }, 20);
    overworld.step(FIXED_DT);
    const ack = overworld.playerData(me).ack;
    assert.ok(ack > 1, `caught up ${ack}`);
    assert.ok(ack < 20, `caught up ${ack}`);
  });

  test("a flood of inputs can't move the player faster: most of it is dropped", () => {
    const { overworld, me } = overworldIn();
    sendInputs({ overworld, me }, 100);
    stepTicks(overworld, 200);
    const simulated = overworld.playerData(me).ack;
    assert.ok(simulated < 50, `simulated ${simulated} of 100`);
    assert.equal(overworld.playerData(me).queue.length, 0);
  });

  test("endFight drops queued inputs and makes the player safe for a while", () => {
    const { overworld, me } = overworldIn();
    sendInputs({ overworld, me }, 10);
    overworld.endFight(me, 1.5);
    const walk = overworld.playerData(me);
    assert.equal(walk.queue.length, 0);
    assert.equal(walk.credits, 0);
    assert.equal(walk.grassDist, 0);
    assert.equal(walk.safeTime, 1.5);
    const before = overworld.playerPos(me);
    overworld.step(FIXED_DT);
    assert.deepEqual(overworld.playerPos(me), before);
  });

  test("a player who joins is safe for at most the world's wake time, so nothing hunts them while they load in", () => {
    const { overworld, me } = overworldIn();
    assert.ok(EMPTY_WORLD.wakeTime > EMPTY_WORLD.safeTime);
    assert.equal(overworld.playerData(me).safeTime, EMPTY_WORLD.wakeTime);
  });

  test("standing still after joining, the grace outlasts a slow start (well past 15 s)", () => {
    const { overworld, me } = overworldIn();
    stepTicks(overworld, Math.round(20 / FIXED_DT));
    assert.ok(overworld.playerData(me).safeTime > 0);
  });

  test("the grace after joining ends at the first step", () => {
    const { overworld, me } = overworldIn();
    stepTicks(overworld, 30);
    overworld.input(me, 1, 1, 0);
    overworld.step(FIXED_DT);
    assert.equal(overworld.playerData(me).safeTime, 0);
  });

  test("a still input (zero, or a resting stick's drift) doesn't end the grace after joining", () => {
    const { overworld, me } = overworldIn();
    overworld.input(me, 1, 0, 0);
    overworld.input(me, 2, 0.05, -0.03);
    stepTicks(overworld, 3);
    assert.ok(overworld.playerData(me).safeTime > EMPTY_WORLD.wakeTime - 1);
  });

  test("the grace after joining ends at the first thing they do (talk, bind, use, open)", () => {
    const { overworld, me } = overworldIn();
    overworld.acted(me);
    assert.equal(overworld.playerData(me).safeTime, 0);
  });

  test("standing still, the grace after joining still runs out at the wake time", () => {
    const { overworld, me } = overworldIn();
    stepTicks(overworld, Math.round(EMPTY_WORLD.wakeTime / FIXED_DT) + 1);
    assert.equal(overworld.playerData(me).safeTime, 0);
  });

  test("the short grace after a won fight isn't cut short by walking", () => {
    const { overworld, me } = overworldIn();
    overworld.endFight(me, EMPTY_WORLD.safeTime);
    overworld.input(me, 1, 1, 0);
    overworld.acted(me);
    overworld.step(FIXED_DT);
    assert.ok(overworld.playerData(me).safeTime > EMPTY_WORLD.safeTime - 2 * FIXED_DT);
  });

  test("waking on the pad gives the wake grace again, ended the same way", () => {
    const { overworld, me } = overworldIn();
    overworld.acted(me);
    overworld.endFight(me, EMPTY_WORLD.safeTime);
    overworld.wake(me, "east");
    assert.equal(overworld.playerData(me).heading, "east");
    assert.equal(overworld.playerData(me).safeTime, EMPTY_WORLD.wakeTime);
    overworld.input(me, 1, 0, 1);
    overworld.step(FIXED_DT);
    assert.equal(overworld.playerData(me).safeTime, 0);
  });

  test("safeTime runs down with game time", () => {
    const { overworld, me } = overworldIn();
    overworld.endFight(me, 1);
    stepTicks(overworld, 30);
    assert.ok(Math.abs(overworld.playerData(me).safeTime - 0.5) < 1e-9);
    stepTicks(overworld, 60);
    assert.equal(overworld.playerData(me).safeTime, 0);
  });
});

describe("Overworld facing", () => {
  test("a player starts facing START_HEADING and turns with each input as the client's prediction does", () => {
    const { overworld, me } = overworldIn();
    assert.equal(overworld.playerData(me).heading, START_HEADING);
    let heading = START_HEADING;
    const moves = [[1, 0], [-1, 1], [0, -1], [0.05, -1], [-0.7, -0.7]] as const;
    moves.forEach(([moveX, moveZ], i) => {
      overworld.input(me, i + 1, moveX, moveZ);
      overworld.step(FIXED_DT);
      heading = faceToward(heading, moveX, moveZ);
      assert.equal(overworld.playerData(me).heading, heading, `after input ${i + 1}`);
    });
  });

  test("standing still keeps the way they last faced", () => {
    const { overworld, me } = overworldIn();
    overworld.input(me, 1, 0, 1);
    stepTicks(overworld, 30);
    assert.equal(overworld.playerData(me).heading, "north");
  });
});

describe("Overworld players", () => {
  test("a player joins at the region's spawn, beside the world's actors", () => {
    const { overworld, me } = overworldIn(TEST_WORLD);
    assert.equal(overworld.map, TEST_WORLD);
    assert.deepEqual(overworld.playerPos(me), TEST_REGION.spawn);
    assert.equal(actors(overworld.world).length, TEST_REGION.spawns.length);
  });

  test("players walk on their own inputs", () => {
    const { overworld, me } = overworldIn();
    const other = overworld.join(TEST_CHARACTER, () => {});
    overworld.input(other, 1, 0, 1);
    overworld.step(FIXED_DT);
    assert.deepEqual(overworld.playerPos(me), TEST_REGION.spawn);
    assert.ok(overworld.playerPos(other).z > TEST_REGION.spawn.z);
  });

  test("a player who leaves is removed", () => {
    const { overworld, me } = overworldIn();
    overworld.leave(me);
    assert.equal(overworld.world.isAlive(me), false);
  });

  test("place moves the player without simulating", () => {
    const { overworld, me } = overworldIn();
    overworld.place(me, { x: 3, z: -4 });
    assert.deepEqual(overworld.playerPos(me), { x: 3, z: -4 });
    assert.equal(overworld.playerData(me).ack, 0);
  });
});

describe("Overworld chance", () => {
  test("rolls with the random source it's given, Math.random by default", () => {
    const given = () => 0.25;
    assert.equal(new Overworld(EMPTY_WORLD, given).rng, given);
    assert.equal(new Overworld(EMPTY_WORLD).rng, Math.random);
  });

  test("the tests' seeded source repeats itself, and gives way to a mocked Math.random", (t) => {
    const a = testRandom(7), b = testRandom(7);
    assert.deepEqual([a(), a(), a()], [b(), b(), b()]);
    t.mock.method(Math, "random", () => 0.5);
    assert.equal(a(), 0.5);
  });
});
