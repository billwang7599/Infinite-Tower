import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { SKY_CAP, SKY_CAP_GLSL, skyCap } from "../../../src/visuals/sky/skyCap.js";

describe("the sky's soft cap", () => {
  it("leaves a sky under the knee exactly as it is", () => {
    for (const c of [[0.2, 0.3, 0.5], [0.6, 0.5, 0.4], [SKY_CAP.knee, 0.1, 0]] as const) assert.deepEqual(skyCap(c), c);
  });

  it("never lets a channel reach white, so a burning dusk keeps its colour", () => {
    const [r, g, b] = skyCap([3.4, 2.2, 1.5]);
    assert.ok(r < 1 && r <= SKY_CAP.ceiling);
    assert.ok(r > g && g > b, "still warm: red over green over blue");
    assert.ok(Math.abs(g / r - 2.2 / 3.4) < 1e-9, "the hue is kept");
  });

  it("keeps a brighter sky brighter, so the gradient up to the sun stays", () => {
    let last = 0;
    for (let m = 0; m < 5; m += 0.05) {
      const [r] = skyCap([m, m * 0.6, m * 0.4]);
      assert.ok(r >= last);
      last = r;
    }
  });

  it("is written in GLSL with the same numbers", () => {
    assert.match(SKY_CAP_GLSL, /vec3 skyCap\(vec3 c\)/);
    assert.ok(SKY_CAP_GLSL.includes(SKY_CAP.knee.toFixed(4)));
  });
});
