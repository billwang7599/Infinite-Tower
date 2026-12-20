import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { WALKER_RADIUS, type EnemyId } from "@infinite-tower/shared";
import { chaseOnSight, chaseSystem } from "../../../src/core/overworld/behaviors/chase.js";
import { moveSystem } from "../../../src/core/overworld/behaviors/move.js";
import { encounterOnTouch, touchSystem } from "../../../src/core/overworld/behaviors/touch.js";
import { OverworldActor, OverworldPlayer } from "../../../src/core/overworld/components.js";
import { spawnActor } from "../../../src/core/overworld/parts.js";
import { TEST_HALF, TEST_REGION, testWorld } from "../../fixtures/world.js";
import { pos, testOverworld } from "./helpers.js";

const ENEMY: EnemyId = "wild-boar";
const TOUCH = { range: 1 };

describe("move", () => {
  test("applies the actor's velocity over dt", () => {
    const f = testOverworld();
    const e = spawnActor(f.world, "wild-boar", { x: 1, z: 1 }, []);
    Object.assign(f.world.require(e, OverworldActor), { vx: 2, vz: -4 });
    moveSystem(f.ctx)(f.world, 0.5);
    assert.deepEqual(pos(f.world, e), { x: 2, z: -1 });
  });

  test("walks by the player's rule: solid tiles and the map's edge stop it", () => {
    const f = testOverworld();
    const { halfWidth, halfDepth } = TEST_HALF;
    const e = spawnActor(f.world, "wild-boar", { x: 0, z: 0 }, []);
    Object.assign(f.world.require(e, OverworldActor), { vx: 1000, vz: -1000 });
    moveSystem(f.ctx)(f.world, 1);
    const at = pos(f.world, e);
    assert.ok(Math.abs(at.x - (halfWidth - WALKER_RADIUS)) < 1e-9 && Math.abs(at.z + halfDepth - WALKER_RADIUS) < 1e-9);
  });

  test("turns the sprite the way it walks, and keeps it when barely moving sideways", () => {
    const f = testOverworld();
    const e = spawnActor(f.world, "wild-boar", { x: 0, z: 0 }, []);
    const actor = f.world.require(e, OverworldActor);
    const run = moveSystem(f.ctx);
    actor.vx = 1;
    run(f.world, 0.1);
    assert.equal(actor.facing, 1);
    actor.vx = -1;
    run(f.world, 0.1);
    assert.equal(actor.facing, -1);
    Object.assign(actor, { vx: 0.01, vz: 1 });
    run(f.world, 0.1);
    assert.equal(actor.facing, -1);
  });
});

describe("going round scenery", () => {
  // One tree on the open field, its tile x ∈ [10, 11], z ∈ [-1, 0].
  const tiles = TEST_REGION.tiles.map((row, r) => (r === 10 ? `${row.slice(0, 30)}T${row.slice(31)}` : row));
  const map = testWorld({ tiles });

  test("one walking straight at a tree steps round it instead of standing stuck", () => {
    const f = testOverworld({ map });
    const e = spawnActor(f.world, "wild-boar", { x: 8, z: -0.5 }, []);
    const run = moveSystem(f.ctx);
    for (let i = 0; i < 120; i++) {
      Object.assign(f.world.require(e, OverworldActor), { vx: 3, vz: 0 });
      run(f.world, 1 / 60);
    }
    assert.ok(pos(f.world, e).x > 11.3, `stuck at ${JSON.stringify(pos(f.world, e))}`);
  });

  test("a chaser with a player straight behind a tree gets round it, not swaying in front of it", () => {
    const f = testOverworld({ map, playerAt: { x: 13, z: -0.5 } });
    const e = spawnActor(f.world, "wild-boar", { x: 8, z: -0.5 },
      [chaseOnSight({ range: 10, noticeTime: 0, speed: 3, giveUpDist: 20 })]);
    const chase = chaseSystem(), move = moveSystem(f.ctx);
    for (let i = 0; i < 180; i++) {
      chase(f.world, 1 / 60);
      move(f.world, 1 / 60);
    }
    assert.ok(pos(f.world, e).x > 11.3, `stuck at ${JSON.stringify(pos(f.world, e))}`);
  });

  test("it still never walks into the tree", () => {
    const f = testOverworld({ map });
    const e = spawnActor(f.world, "wild-boar", { x: 8, z: -0.5 }, []);
    const run = moveSystem(f.ctx);
    for (let i = 0; i < 120; i++) {
      Object.assign(f.world.require(e, OverworldActor), { vx: 3, vz: 0 });
      run(f.world, 1 / 60);
      const at = pos(f.world, e);
      const inX = at.x + WALKER_RADIUS > 10 + 1e-9 && at.x - WALKER_RADIUS < 11 - 1e-9;
      const inZ = at.z + WALKER_RADIUS > -1 + 1e-9 && at.z - WALKER_RADIUS < 0 - 1e-9;
      assert.ok(!(inX && inZ), `in the tree at ${JSON.stringify(at)}`);
    }
  });

  test("sliding along a wall it walks into slantwise needs no detour", () => {
    const f = testOverworld({ map });
    const { halfDepth } = TEST_HALF;
    const e = spawnActor(f.world, "wild-boar", { x: 0, z: halfDepth - WALKER_RADIUS }, []);
    Object.assign(f.world.require(e, OverworldActor), { vx: 1, vz: 1 });
    moveSystem(f.ctx)(f.world, 0.5);
    assert.deepEqual(pos(f.world, e), { x: 0.5, z: halfDepth - WALKER_RADIUS });
  });
});

describe("encounter on touch", () => {
  test("touching the player starts a fight against that actor's enemy", () => {
    const f = testOverworld({ playerAt: { x: 0.5, z: 0 } });
    const e = spawnActor(f.world, "wild-boar", { x: 0, z: 0 }, [encounterOnTouch(TOUCH)]);
    touchSystem(f.ctx)(f.world, 0.1);
    assert.deepEqual(f.encounters, [{ player: f.player, source: e, enemy: ENEMY }]);
  });

  test("nothing happens out of range", () => {
    const f = testOverworld({ playerAt: { x: TOUCH.range + 0.1, z: 0 } });
    spawnActor(f.world, "wild-boar", { x: 0, z: 0 }, [encounterOnTouch(TOUCH)]);
    touchSystem(f.ctx)(f.world, 0.1);
    assert.equal(f.encounters.length, 0);
  });

  test("a safe player can't be touched into a fight", () => {
    const f = testOverworld({ playerAt: { x: 0, z: 0 } });
    f.world.require(f.player, OverworldPlayer).safeTime = 1;
    spawnActor(f.world, "wild-boar", { x: 0, z: 0 }, [encounterOnTouch(TOUCH)]);
    touchSystem(f.ctx)(f.world, 0.1);
    assert.equal(f.encounters.length, 0);
  });

  test("a player in a battle can't be touched into another", () => {
    const f = testOverworld({ playerAt: { x: 0, z: 0 } });
    f.world.require(f.player, OverworldPlayer).fighting = true;
    spawnActor(f.world, "wild-boar", { x: 0, z: 0 }, [encounterOnTouch(TOUCH)]);
    touchSystem(f.ctx)(f.world, 0.1);
    assert.equal(f.encounters.length, 0);
  });

  test("two actors touching at once start only one fight", () => {
    const f = testOverworld({ playerAt: { x: 0, z: 0 } });
    spawnActor(f.world, "wild-boar", { x: 0.2, z: 0 }, [encounterOnTouch(TOUCH)]);
    spawnActor(f.world, "wild-boar", { x: -0.2, z: 0 }, [encounterOnTouch(TOUCH)]);
    touchSystem(f.ctx)(f.world, 0.1);
    assert.equal(f.encounters.length, 1);
  });

  test("actors without the part never start fights", () => {
    const f = testOverworld({ playerAt: { x: 0, z: 0 } });
    spawnActor(f.world, "wild-boar", { x: 0, z: 0 }, []);
    touchSystem(f.ctx)(f.world, 0.1);
    assert.equal(f.encounters.length, 0);
  });
});
