import assert from "node:assert/strict";
import { test } from "node:test";
import { farGround } from "../../../src/visuals/sky/farGround.js";

const air = { density: 0.02, falloffM: 5, baseY: 0, clearM: 0, beams: 1, beamsReachM: 70, eye: { y: 5 } };
const at = (change: Partial<typeof air>, fogDensity = 0.011) =>
  farGround({ ...air, ...change }, fogDensity, { haze: 0, fog: 0, sun: 0, beams: 0 });

test("in thick fog the far ground is the fog's colour alone", () => {
  const far = at({}, 0.05);
  assert.ok(Math.abs(far.fog - 1) < 1e-6);
  assert.ok(far.haze < 1e-6 && far.sun < 1e-6);
});

test("thicker air puts more of its haze and beams over the far ground", () => {
  const thin = at({ density: 0.01 }), thick = at({ density: 0.05 });
  assert.ok(thick.haze > thin.haze && thick.sun > thin.sun && thick.beams > thin.beams);
  assert.ok(thick.fog < thin.fog);
});

test("without shafts nothing is laid over it", () => {
  assert.equal(at({ beams: 0 }).beams, 0);
});
