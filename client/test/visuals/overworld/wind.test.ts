import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { WIND, windAt } from "../../../src/visuals/overworld/wind.js";

describe("one wind", () => {
  test("a gust travels the way the wind blows, at its speed", () => {
    const dt = 0.5, step = WIND.gustSpeed * dt;
    for (const [x, z, t] of [[3, 4, 10], [-20, 7, 100], [41, -13, 7]] as const) {
      const now = windAt(x, z, t).lean, later = windAt(x + WIND.dirX * step, z + WIND.dirZ * step, t + dt).lean;
      assert.ok(Math.abs(now - later) < 0.03, `${now} vs ${later}`);
    }
  });

  test("the lean always stays with the wind, from the calm share up to a full gust", () => {
    let lo = 1, hi = 0;
    for (let i = 0; i < 2000; i++) {
      const { lean, flutter } = windAt(i * 0.37, i * -0.21, i * 0.05);
      lo = Math.min(lo, lean);
      hi = Math.max(hi, lean);
      assert.ok(Math.abs(flutter) <= 1);
    }
    assert.ok(lo >= WIND.calm - 1e-9 && hi <= 1);
    assert.ok(hi - lo > 0.4, "gusts stand out from the calm");
  });

  test("it is smooth: a small step in place or time moves the lean only a little", () => {
    for (let i = 0; i < 200; i++) {
      const a = windAt(i, i * 0.5, i * 0.3).lean, b = windAt(i + 0.01, i * 0.5, i * 0.3 + 0.01).lean;
      assert.ok(Math.abs(a - b) < 0.02);
    }
  });
});
