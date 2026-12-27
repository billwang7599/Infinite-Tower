import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  BURDEN, FIXED_DT, WALKER_RADIUS, World, stepWalker, type Vec2, type WalkInput, type WorldLayout,
} from "@infinite-tower/shared";
import { OverworldActor, OverworldPos, type OverworldState } from "../../../src/modes/overworld/components.js";
import { Prediction } from "../../../src/modes/overworld/prediction.js";
import { FakeNet } from "../../fixtures/fake-net.js";
import { testMap } from "../../fixtures/map.js";

/** An open 20 x 10 field: x ∈ [-10, 10], z ∈ [-5, 5]. */
const LEVEL = testMap(Array.from({ length: 10 }, () => ".".repeat(20)));

const RIGHT: WalkInput = { moveX: 1, moveZ: 0 };
const UP_LEFT: WalkInput = { moveX: -1, moveZ: 1 };
const STILL: WalkInput = { moveX: 0, moveZ: 0 };

function setup(map: WorldLayout | null = LEVEL, start: Vec2 = { x: 0, z: 0 }) {
  const world = new World();
  const player = world.spawn();
  const pos = world.add(player, OverworldPos, { ...start });
  const actor = world.add(player, OverworldActor, { kind: "player", vx: 0, vz: 0, heading: "south", alert: false });
  const view = { map } as OverworldState;
  const net = new FakeNet();
  const prediction = new Prediction(world, view, player, net);
  return { prediction, pos, actor, view, net };
}

/** Where shared stepWalker takes `from` with these inputs: what the server will compute. */
function walk(from: Vec2, inputs: WalkInput[], pace = 1): Vec2 {
  const pos = { ...from };
  for (const input of inputs) stepWalker(LEVEL, pos, input, FIXED_DT, { pace });
  return pos;
}

describe("Prediction.step", () => {
  test("standing still sends nothing and doesn't move", () => {
    const { prediction, pos, net } = setup();
    prediction.step(STILL);
    prediction.step(STILL);
    assert.deepEqual(net.sent, []);
    assert.deepEqual(pos, { x: 0, z: 0 });
  });

  test("standing still stops the player", () => {
    const { prediction, actor } = setup();
    prediction.step(RIGHT);
    prediction.step(STILL);
    assert.equal(actor.vx, 0);
    assert.equal(actor.vz, 0);
  });

  test("each moving input is sent with the next sequence number", () => {
    const { prediction, net } = setup();
    prediction.step(RIGHT);
    prediction.step(STILL);
    prediction.step(UP_LEFT);
    prediction.step({ moveX: 0, moveZ: -0.5 });
    assert.deepEqual(net.sent, [
      { t: "input", seq: 1, moveX: 1, moveZ: 0, look: 0 },
      { t: "input", seq: 2, moveX: -1, moveZ: 1 },
      { t: "input", seq: 3, moveX: 0, moveZ: -0.5 },
    ]);
  });

  test("the way they look goes along when it has changed, a full turn being none", () => {
    const { prediction, net } = setup();
    for (const turns of [1, 1.001, 2.5, 3.999]) prediction.step(RIGHT, turns);
    assert.deepEqual(net.sent.map((m) => (m.t === "input" ? m.look : null)), [1, undefined, 2.5, 0]);
  });

  test("moves the player locally exactly as the shared walking rules do", () => {
    const { prediction, pos, actor } = setup();
    const inputs = [RIGHT, RIGHT, UP_LEFT, { moveX: 0.3, moveZ: -0.7 }, STILL, UP_LEFT];
    for (const input of inputs) prediction.step(input);
    assert.deepEqual(pos, walk({ x: 0, z: 0 }, inputs));
    const vel = { vx: 0, vz: 0 };
    stepWalker(LEVEL, { x: 0, z: 0 }, UP_LEFT, FIXED_DT, { vel });
    assert.deepEqual({ vx: actor.vx, vz: actor.vz }, vel);
  });

  test("walks at the pace it's given (an overloaded bag), as the server does", () => {
    const { prediction, pos } = setup();
    prediction.pace = BURDEN.overloadedPace;
    const inputs = [RIGHT, UP_LEFT, RIGHT];
    for (const input of inputs) prediction.step(input);
    assert.deepEqual(pos, walk({ x: 0, z: 0 }, inputs, BURDEN.overloadedPace));
  });

  test("stops at the map's edge, like the server", () => {
    const { prediction, pos } = setup(LEVEL, { x: 8.99, z: 0 });
    const inputs = Array.from({ length: 30 }, () => RIGHT);
    for (const input of inputs) prediction.step(input);
    assert.deepEqual(pos, walk({ x: 8.99, z: 0 }, inputs));
    assert.ok(Math.abs(pos.x - (LEVEL.bounds.x + LEVEL.bounds.w - WALKER_RADIUS)) < 1e-9);
  });

  test("the heading follows the walk in four ways, and standing still keeps it", () => {
    const { prediction, actor } = setup();
    const inputs = [
      { moveX: -1, moveZ: 0 }, STILL, { moveX: 0, moveZ: 1 }, { moveX: 0.5, moveZ: 0 }, { moveX: 0, moveZ: -1 },
    ];
    const faced = inputs.map((input) => {
      prediction.step(input);
      return actor.heading;
    });
    assert.deepEqual(faced, ["west", "west", "north", "east", "south"]);
  });

  test("with no world yet, nothing moves and nothing is sent", () => {
    const { prediction, pos, net } = setup(null);
    for (const input of [RIGHT, UP_LEFT]) prediction.step(input);
    assert.deepEqual({ pos, sent: net.sent }, { pos: { x: 0, z: 0 }, sent: [] });
  });

  test("once the world arrives: walks, sends from sequence number 1, replays nothing from before", () => {
    const { prediction, pos, view, net } = setup(null);
    prediction.step(UP_LEFT);
    view.map = LEVEL;
    prediction.step(RIGHT);
    assert.deepEqual(net.sent, [{ t: "input", seq: 1, moveX: 1, moveZ: 0, look: 0 }]);
    prediction.reconcile(0, { x: 2, z: 1 });
    assert.deepEqual(pos, walk({ x: 2, z: 1 }, [RIGHT]));
  });
});

describe("Prediction.reconcile", () => {
  test("restarts from the server's position and replays only the inputs after ack", () => {
    const { prediction, pos } = setup();
    const inputs = [RIGHT, RIGHT, UP_LEFT, UP_LEFT, RIGHT];
    for (const input of inputs) prediction.step(input);
    const at = { x: 3, z: -2 };
    prediction.reconcile(2, at);
    assert.deepEqual(pos, walk(at, inputs.slice(2)));
  });

  test("replays at the current pace", () => {
    const { prediction, pos } = setup();
    const inputs = [RIGHT, RIGHT, UP_LEFT];
    for (const input of inputs) prediction.step(input);
    prediction.pace = BURDEN.overloadedPace;
    const at = { x: 1, z: 1 };
    prediction.reconcile(1, at);
    assert.deepEqual(pos, walk(at, inputs.slice(1), BURDEN.overloadedPace));
  });

  test("does not change the given position object", () => {
    const { prediction, pos } = setup();
    prediction.step(RIGHT);
    const at = { x: 3, z: -2 };
    prediction.reconcile(0, at);
    assert.deepEqual(at, { x: 3, z: -2 });
    assert.notEqual(pos, at);
  });

  test("with everything acked, the player is where the server says", () => {
    const { prediction, pos } = setup();
    prediction.step(RIGHT);
    prediction.step(UP_LEFT);
    prediction.reconcile(2, { x: -1, z: 1.5 });
    assert.deepEqual(pos, { x: -1, z: 1.5 });
  });

  test("acked inputs are not replayed again later", () => {
    const { prediction, pos } = setup();
    const inputs = [RIGHT, UP_LEFT, RIGHT, UP_LEFT];
    for (const input of inputs) prediction.step(input);
    prediction.reconcile(3, { x: 1, z: 1 });
    prediction.reconcile(1, { x: 2, z: 2 });
    assert.deepEqual(pos, walk({ x: 2, z: 2 }, inputs.slice(3)));
  });

  test("standing still in between doesn't add anything to replay", () => {
    const { prediction, pos } = setup();
    prediction.step(RIGHT);
    prediction.step(STILL);
    prediction.step(STILL);
    prediction.step(UP_LEFT);
    prediction.reconcile(0, { x: 0, z: 0 });
    assert.deepEqual(pos, walk({ x: 0, z: 0 }, [RIGHT, UP_LEFT]));
  });

  test("when the server agrees, nothing visibly corrects", () => {
    const { prediction, pos } = setup();
    const inputs = [RIGHT, UP_LEFT, RIGHT, RIGHT];
    for (const input of inputs) prediction.step(input);
    const before = { ...pos };
    prediction.reconcile(2, walk({ x: 0, z: 0 }, inputs.slice(0, 2)));
    assert.deepEqual(pos, before);
  });
});

describe("Prediction.reset", () => {
  test("puts the player where the server says and stops them", () => {
    const { prediction, pos, actor } = setup();
    prediction.step(RIGHT);
    prediction.reset({ x: -7, z: 3 });
    assert.deepEqual(pos, { x: -7, z: 3 });
    assert.equal(actor.vx, 0);
    assert.equal(actor.vz, 0);
  });

  test("drops the unconfirmed inputs", () => {
    const { prediction, pos } = setup();
    prediction.step(RIGHT);
    prediction.step(RIGHT);
    prediction.reset({ x: -7, z: 3 });
    prediction.reconcile(0, { x: -6, z: 3 });
    assert.deepEqual(pos, { x: -6, z: 3 });
  });

  test("sequence numbers keep counting after a reset", () => {
    const { prediction, net } = setup();
    prediction.step(RIGHT);
    prediction.reset({ x: 0, z: 0 });
    prediction.step(RIGHT);
    assert.deepEqual(net.sent.map((m) => (m.t === "input" ? m.seq : null)), [1, 2]);
  });
});
