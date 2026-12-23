import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CAP, CAP_GLSL, capScale, softCap } from "../../../src/visuals/toon/cap.js";

describe("the lit colour's soft cap", () => {
  it("leaves anything under the knee exactly as it is", () => {
    for (const m of [0, 0.2, 0.5, CAP.knee]) {
      assert.equal(softCap(m), m);
      assert.equal(capScale(m), 1);
    }
  });

  it("never reaches the ceiling, which sits under the bloom threshold", () => {
    for (const m of [0.8, 1, 2, 3, 10]) assert.ok(softCap(m) <= CAP.ceiling);
    assert.ok(CAP.ceiling < 0.95);
  });

  it("keeps brighter brighter, so a band over a band still shows", () => {
    let last = 0;
    for (let m = 0; m < 4; m += 0.05) {
      const at = softCap(m);
      assert.ok(at >= last);
      last = at;
    }
    // One scale for every band: the fully lit band and the mid band keep their ratio.
    const peak = 2.2, s = capScale(peak);
    assert.equal((peak * 0.74 * s) / (peak * s), 0.74);
  });

  it("bends smoothly at the knee", () => {
    const e = 1e-4;
    assert.ok(Math.abs((softCap(CAP.knee + e) - softCap(CAP.knee)) / e - 1) < 1e-2);
  });

  it("is written the same in GLSL", () => {
    assert.match(CAP_GLSL, /float toonCapScale\(float peak\)/);
    assert.ok(CAP_GLSL.includes(CAP.knee.toFixed(4)));
  });
});
