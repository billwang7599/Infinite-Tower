import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  BATTLE_WAIT_CAP_TIME, battleSettled, SETTLED_FRAME_MS, SETTLED_FRAMES, startBattleWait,
} from "../../src/game/battleWait.js";

const FAST_MS = 16;

describe("the black after the switch waits for the arena", () => {
  test("it lets go after a few quick frames of a ready arena", () => {
    const wait = startBattleWait();
    const done = Array.from({ length: SETTLED_FRAMES }, () => battleSettled(wait, true, FAST_MS));
    assert.deepEqual(done, [...Array(SETTLED_FRAMES - 1).fill(false), true]);
  });

  test("it holds while the arena's shaders are still being readied", () => {
    const wait = startBattleWait();
    for (let i = 0; i < 20; i++) assert.equal(battleSettled(wait, false, FAST_MS), false);
  });

  test("a slow frame starts the count again, so no long frame lands in the fade", () => {
    const wait = startBattleWait();
    for (let i = 0; i < SETTLED_FRAMES - 1; i++) battleSettled(wait, true, FAST_MS);
    assert.equal(battleSettled(wait, true, SETTLED_FRAME_MS + 300), false);
    for (let i = 0; i < SETTLED_FRAMES - 1; i++) assert.equal(battleSettled(wait, true, FAST_MS), false);
    assert.equal(battleSettled(wait, true, FAST_MS), true);
  });

  test("it never holds past the cap, ready or not", () => {
    const wait = startBattleWait();
    let frames = 0;
    while (!battleSettled(wait, false, 100)) frames++;
    assert.ok(Math.abs((frames + 1) * 0.1 - BATTLE_WAIT_CAP_TIME) < 0.11);
    assert.ok(BATTLE_WAIT_CAP_TIME >= 1.5 && BATTLE_WAIT_CAP_TIME <= 4);
  });

  test("a slow but steady machine still lets go: only a stall is too slow", () => {
    const wait = startBattleWait();
    battleSettled(wait, false, 900);
    for (let i = 0; i < SETTLED_FRAMES - 1; i++) assert.equal(battleSettled(wait, true, 65), false);
    assert.equal(battleSettled(wait, true, 65), true);
    assert.ok(SETTLED_FRAME_MS >= 70 && SETTLED_FRAME_MS <= 150);
  });

  test("the switch's own frame (building the arena) doesn't count toward the cap", () => {
    const wait = startBattleWait();
    assert.equal(battleSettled(wait, false, 2500), false);
    for (let i = 0; i < 3; i++) assert.equal(battleSettled(wait, false, 400), false);
    assert.equal(battleSettled(wait, false, BATTLE_WAIT_CAP_TIME * 1000 - 1200), true);
  });

  test("an arena already readied (a later fight) adds only a few frames", () => {
    assert.ok(SETTLED_FRAMES * FAST_MS < 100);
  });
});
