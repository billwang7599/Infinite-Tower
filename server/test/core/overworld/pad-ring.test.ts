import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { distXZ, type Vec2 } from "@infinite-tower/shared";
import { ChaseOnSight, chaseOnSight, chaseSystem } from "../../../src/core/overworld/behaviors/chase.js";
import { moveSystem } from "../../../src/core/overworld/behaviors/move.js";
import { encounterOnTouch, touchSystem } from "../../../src/core/overworld/behaviors/touch.js";
import { wander, wanderSystem } from "../../../src/core/overworld/behaviors/wander.js";
import { OverworldActor, OverworldPos, SummoningPad } from "../../../src/core/overworld/components.js";
import { Spawner } from "../../../src/core/overworld/spawner.js";
import type { Spawn } from "../../../src/core/world/region.js";
import { WORLD } from "../../../src/core/world/index.js";
import { PAD_RING, padDist } from "../../../src/core/overworld/padRing.js";
import { TEST_WORLD } from "../../fixtures/world.js";
import { spawnActor } from "../../../src/core/overworld/parts.js";
import { pos, testOverworld } from "./helpers.js";

const DT = 0.125;
/** The test field's open middle, well clear of its trees. */
const PAD: Vec2 = { x: 0, z: 0 };

function withPad(playerAt: Vec2, rng: () => number = Math.random) {
  const f = testOverworld({ playerAt, rng });
  const pad = f.world.spawn();
  f.world.add(pad, OverworldPos, { ...PAD });
  f.world.add(pad, SummoningPad, { region: "test-region", view: 0 });
  const systems = [chaseSystem(), wanderSystem(f.ctx), moveSystem(f.ctx), touchSystem(f.ctx)];
  return { ...f, step: (times = 1) => { for (let i = 0; i < times; i++) for (const s of systems) s(f.world, DT); } };
}

describe("the ring round a summoning pad", () => {
  test("covers a 4 x 4 pad with room to spare", () => {
    assert.ok(PAD_RING > Math.hypot(2, 2) + 0.5, `ring ${PAD_RING}`);
  });

  test("a wanderer beside the pad never walks into the ring", () => {
    let seed = 1;
    const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const f = withPad({ x: -18, z: 9 }, rng);
    const e = spawnActor(f.world, "wild-boar", { x: PAD_RING + 0.5, z: 0 }, [wander({ speed: 3, minDist: 2, maxDist: 7 })]);
    let closest = Infinity;
    for (let i = 0; i < 2000; i++) {
      f.step();
      closest = Math.min(closest, distXZ(pos(f.world, e), PAD));
    }
    assert.ok(closest >= PAD_RING - 1e-9, `came to ${closest.toFixed(2)}`);
  });

  test("a chaser doesn't hunt a player standing on the pad, and never touches them", () => {
    const f = withPad({ x: 1, z: 0 });
    const e = spawnActor(f.world, "grey-wolf", { x: PAD_RING + 1, z: 0 }, [
      chaseOnSight({ range: 8, noticeTime: 0.25, speed: 5 }), encounterOnTouch({ range: 0.8 }),
    ]);
    f.step(200);
    assert.equal(f.encounters.length, 0);
    assert.ok(distXZ(pos(f.world, e), PAD) >= PAD_RING - 1e-9);
  });

  test("a player who steps off the pad and out of the ring can be hunted again", () => {
    const f = withPad({ x: PAD_RING + 2, z: 0 });
    spawnActor(f.world, "grey-wolf", { x: PAD_RING + 5, z: 0 }, [
      chaseOnSight({ range: 8, noticeTime: 0.25, speed: 5 }), encounterOnTouch({ range: 0.8 }),
    ]);
    f.step(40);
    assert.equal(f.encounters.length, 1);
  });

  test("a monster that finds itself inside the ring may walk out of it", () => {
    const f = withPad({ x: -18, z: 9 });
    const e = spawnActor(f.world, "wild-boar", { x: 1, z: 0 }, []);
    const actor = f.world.require(e, OverworldActor);
    actor.vx = 2;
    f.step(4);
    assert.ok(pos(f.world, e).x > 1.5, `at ${pos(f.world, e).x}`);
  });

  test("a chaser whose player steps into the ring gives up at once and stays calm, with no jitter on the edge", () => {
    const f = withPad({ x: PAD_RING + 3, z: 0 });
    const e = spawnActor(f.world, "grey-wolf", { x: PAD_RING + 8, z: 0 }, [
      chaseOnSight({ range: 8, noticeTime: 0.25, speed: 5 }), encounterOnTouch({ range: 0.8 }),
    ]);
    f.step(4);
    assert.equal(f.world.require(e, ChaseOnSight).state, "chase");
    f.world.require(f.player, OverworldPos).x = PAD_RING - 1;
    f.step();
    assert.equal(f.world.require(e, ChaseOnSight).state, "calm");
    const actor = f.world.require(e, OverworldActor);
    assert.equal(actor.alert, false);
    let closest = Infinity;
    for (let i = 0; i < 80; i++) {
      f.step();
      assert.notEqual(f.world.require(e, ChaseOnSight).state, "chase");
      closest = Math.min(closest, distXZ(pos(f.world, e), PAD));
    }
    assert.ok(closest >= PAD_RING - 1e-9, `came to ${closest.toFixed(2)}`);
    assert.equal(f.encounters.length, 0);
  });

  test("a chaser with the pad in its way goes round the ring, not through it, and still reaches its player", () => {
    const f = withPad({ x: -(PAD_RING + 1.5), z: 0.3 });
    const e = spawnActor(f.world, "grey-wolf", { x: PAD_RING + 1.5, z: 0 }, [
      chaseOnSight({ range: 12, noticeTime: 0.25, speed: 5 }), encounterOnTouch({ range: 0.8 }),
    ]);
    let closest = Infinity;
    for (let i = 0; i < 200 && f.encounters.length === 0; i++) {
      f.step();
      closest = Math.min(closest, distXZ(pos(f.world, e), PAD));
    }
    assert.ok(closest >= PAD_RING - 1e-9, `came to ${closest.toFixed(2)}`);
    assert.equal(f.encounters.length, 1);
  });

  test("a monster that would come back across its region into a ring comes back where it was", () => {
    const f = withPad({ x: 1, z: 1 });
    const def: Spawn = { ...TEST_WORLD.spawns[0]!, at: { x: 2, z: 2 }, away: { x: 1, z: 0 }, respawnTime: 1 };
    const spawner = new Spawner(f.world, [def]);
    const [first] = [...f.world.query(OverworldActor)].map(([a]) => a);
    f.world.destroy(first!);
    f.world.flush();
    spawner.system(f.world, 0);
    spawner.system(f.world, 2);
    const [back] = [...f.world.query(OverworldActor)].map(([a]) => a);
    assert.deepEqual({ ...pos(f.world, back!) }, def.at);
  });
});

describe("the real world's pads", () => {
  test("no monster spawns, or comes back, inside a pad's ring", () => {
    const pads = WORLD.regions.filter((r) => r.hasPad).map((r) => r.spawn);
    assert.ok(pads.length > 0);
    for (const s of WORLD.spawns) {
      assert.ok(padDist(pads, s.at) >= PAD_RING, `${s.enemy} at ${JSON.stringify(s.at)}`);
      assert.ok(padDist(pads, s.away) >= PAD_RING, `${s.enemy} away ${JSON.stringify(s.away)}`);
    }
  });
});
