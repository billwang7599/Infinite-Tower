import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { GROUND_WAIT_CAP_TIME, groundSettled } from "../../src/game/groundWait.js";

describe("the title waits for the ground round you", () => {
  test("it holds while the ground is still being built", () => {
    assert.equal(groundSettled(false, 1), false);
  });

  test("it lets go as soon as the ground is built", () => {
    assert.equal(groundSettled(true, 0), true);
  });

  test("it never holds longer than the cap, built or not (in play, missing ground is built at once)", () => {
    assert.equal(groundSettled(false, GROUND_WAIT_CAP_TIME), true);
    assert.ok(GROUND_WAIT_CAP_TIME > 0 && GROUND_WAIT_CAP_TIME <= 10);
  });

  test("back in a fight (a reload mid-fight), it doesn't wait for the overworld's ground: the fight runs on", () => {
    assert.equal(groundSettled(false, 0, "battle"), true);
    assert.equal(groundSettled(false, 0, "overworld"), false);
  });
});
