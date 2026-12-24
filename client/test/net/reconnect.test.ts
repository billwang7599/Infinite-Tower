import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { NotLoggedInError } from "../../src/net/net.js";
import { reconnect } from "../../src/net/reconnect.js";

/** A clock that only moves when the code waits, or a try takes time. */
function clock() {
  let nowMs = 0;
  return {
    nowMs: () => nowMs,
    sleep: async (ms: number) => { nowMs += ms; },
    pass: (ms: number) => { nowMs += ms; },
  };
}

describe("reconnect", () => {
  test("tries again after each failure, and gives what the first success gives", async () => {
    const time = clock();
    let tries = 0;
    const got = await reconnect(async () => {
      if (++tries < 3) throw new Error("unreachable");
      return "joined";
    }, { forMs: 10_000, gapMs: 1000, ...time });
    assert.equal(got, "joined");
    assert.equal(tries, 3);
    assert.equal(time.nowMs(), 2000);
  });

  test("gives up once its time is spent, never starting a try after it", async () => {
    const time = clock();
    let tries = 0;
    const got = await reconnect(async () => {
      tries++;
      time.pass(3000);
      throw new Error("timed out");
    }, { forMs: 10_000, gapMs: 1000, ...time });
    assert.equal(got, null);
    assert.equal(tries, 3);
  });

  test("a login gone is no use retrying", async () => {
    const time = clock();
    let tries = 0;
    const got = await reconnect(async () => {
      tries++;
      throw new NotLoggedInError();
    }, { forMs: 10_000, gapMs: 1000, ...time });
    assert.equal(got, null);
    assert.equal(tries, 1);
  });
});
