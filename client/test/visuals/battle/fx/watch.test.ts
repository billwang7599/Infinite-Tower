import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { ARENA_LOOK_IDS } from "@infinite-tower/shared";
import { FLOOR_STYLES } from "../../../../src/visuals/battle/fx/floors.js";
import { charging, momentsOf, type Seen } from "../../../../src/visuals/battle/fx/watch.js";

const player = (action: Seen["action"], grounded = true): Seen => ({ action, state: null, grounded, alive: true });
const enemy = (state: Seen["state"], alive = true): Seen => ({ action: null, state, grounded: null, alive });

describe("what a fighter's changes kick up", () => {
  test("a dodge kicks once, as it starts", () => {
    assert.deepEqual(momentsOf(player("none"), player("dodge")), ["kick"]);
    assert.deepEqual(momentsOf(player("dodge"), player("dodge")), []);
  });

  test("coming down lands", () => {
    assert.deepEqual(momentsOf(player("none", false), player("none", true)), ["land"]);
  });

  test("a rush kicks off, and lands as it ends", () => {
    assert.deepEqual(momentsOf(enemy("chargeWindup"), enemy("charge")), ["kick"]);
    assert.deepEqual(momentsOf(enemy("pounce"), enemy("pounceRecover")), ["land"]);
    assert.deepEqual(momentsOf(enemy("weaponWindup"), enemy("weaponRecover")), []);
    assert.ok(charging(enemy("charge")) && !charging(enemy("charge", false)));
  });

  test("a poise break and a death show once; the first look shows nothing", () => {
    assert.deepEqual(momentsOf(enemy("approach"), enemy("staggered")), ["poiseBreak"]);
    assert.deepEqual(momentsOf(enemy("lunge"), enemy("dead", false)), ["death"]);
    assert.deepEqual(momentsOf(enemy("dead", false), enemy("dead", false)), []);
    assert.deepEqual(momentsOf(null, enemy("charge")), []);
  });

  test("every arena's floor kicks up something of its own", () => {
    const looks = ARENA_LOOK_IDS.map((id) => JSON.stringify(FLOOR_STYLES[id]));
    assert.equal(new Set(looks).size, ARENA_LOOK_IDS.length);
    assert.ok(FLOOR_STYLES.mire.ripple, "the mire splashes");
  });
});
