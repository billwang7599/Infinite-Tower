import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  ATMOSPHERE, airDensity, hgPhase, heightFogDepth, scatterPhase,
} from "../../../src/visuals/post/scatter.js";

const near = (a: number, b: number, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} vs ${b}`);

describe("scatter maths", () => {
  test("Henyey-Greenstein integrates to one over the sphere, and leans forward for g > 0", () => {
    for (const g of [0, 0.4, 0.75]) {
      let sum = 0;
      const n = 20000;
      for (let i = 0; i < n; i++) {
        const mu = -1 + (2 * (i + 0.5)) / n;
        sum += hgPhase(mu, g) * 2 * Math.PI * (2 / n);
      }
      near(sum, 1, 1e-3);
    }
    assert.ok(hgPhase(1, 0.6) > 10 * hgPhase(-1, 0.6));
  });

  test("the scatter phase glows toward the light and keeps a floor away from it", () => {
    assert.ok(scatterPhase(1) > scatterPhase(0));
    assert.ok(scatterPhase(-1) > 0);
  });

  test("height fog: a level ray gathers density × distance; thinner higher up", () => {
    const f = { density: 0.05, falloffM: 6, baseY: 0 };
    near(heightFogDepth(0, 0, 10, f), 0.5);
    near(heightFogDepth(6, 0, 10, f), 0.5 * Math.exp(-1));
    // A slanted ray matches the integral taken in small steps.
    let steps = 0;
    const dirY = 0.4, n = 10000;
    for (let i = 0; i < n; i++) steps += f.density * Math.exp(-(2 + dirY * (i + 0.5) * (30 / n)) / f.falloffM) * (30 / n);
    near(heightFogDepth(2, dirY, 30, f), steps, 1e-5);
    near(heightFogDepth(2, -dirY, 30, f), heightFogDepth(2 - dirY * 30, dirY, 30, f), 1e-9);
  });

  test("the air is thicker at dawn and dusk than at noon, and thicker in a misty mood", () => {
    const noon = airDensity({ sunAltDeg: 60, fogDensity: 0.011, night: 0 });
    const dusk = airDensity({ sunAltDeg: 4, fogDensity: 0.011, night: 0 });
    const misty = airDensity({ sunAltDeg: 60, fogDensity: 0.032, night: 0 });
    assert.ok(dusk > noon * 1.5);
    assert.ok(misty > noon * 1.5);
    const midnight = airDensity({ sunAltDeg: -40, fogDensity: 0.011, night: 1 });
    assert.ok(midnight > 0 && midnight < dusk);
  });

  test("low costs nothing; dearer tiers march more steps; only high and ultra march shafts", () => {
    assert.equal(ATMOSPHERE.low.on, false);
    assert.equal(ATMOSPHERE.medium.on, true);
    assert.equal(ATMOSPHERE.medium.shaftSteps, 0);
    assert.ok(ATMOSPHERE.high.shaftSteps > 0);
    assert.ok(ATMOSPHERE.ultra.shaftSteps > ATMOSPHERE.high.shaftSteps);
    for (const tier of ["medium", "high", "ultra"] as const) assert.ok(ATMOSPHERE[tier].resolution <= 0.5);
  });
});
