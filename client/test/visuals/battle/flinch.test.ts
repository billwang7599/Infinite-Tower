import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { FLINCH, flinchOf, NO_FLINCH } from "../../../src/visuals/battle/flinch.js";
import type { Impact } from "../../../src/visuals/battle/impact.js";

const at = (ageMs: number, push = { x: 0, y: 0, z: 0.18 }, pushMs = 140): Impact => ({ ageMs, push, pushMs });

describe("a struck body flinches away from the blow, drawing only", () => {
  test("none without a jolt, before it starts (held back) or once it's over", () => {
    assert.deepEqual(flinchOf(undefined, 0), NO_FLINCH);
    assert.deepEqual(flinchOf(at(-10), 0), NO_FLINCH);
    assert.deepEqual(flinchOf(at(140), 0), NO_FLINCH);
  });

  test("pushed back against its facing it leans back; pushed to its right it rolls right", () => {
    // Facing +z (yaw 0): a push toward -z is back, toward +x... its right is (cos 0, -sin 0) = +x.
    const back = flinchOf(at(40, { x: 0, y: 0, z: -0.18 }), 0);
    assert.ok(back.backRad > 0.1, `${back.backRad}`);
    assert.ok(Math.abs(back.rollRad) < 1e-9);
    const right = flinchOf(at(40, { x: 0.18, y: 0, z: 0 }), 0);
    assert.ok(right.rollRad > 0.1 && Math.abs(right.backRad) < 1e-9);
    // Turned half round, the same push is ahead of it: it leans the other way.
    assert.ok(flinchOf(at(40, { x: 0, y: 0, z: -0.18 }), Math.PI).backRad < -0.1);
  });

  test("it rises fast and comes back slower, peaking in the jolt's first half", () => {
    const bend = (ms: number) => flinchOf(at(ms, { x: 0, y: 0, z: -0.18 }), 0).backRad;
    let peakMs = 0;
    for (let ms = 0; ms < 140; ms += 2) if (bend(ms) > bend(peakMs)) peakMs = ms;
    assert.ok(peakMs < 70, `peak at ${peakMs} ms`);
    assert.ok(bend(130) < bend(peakMs) * 0.5);
  });

  test("a bigger jolt flinches harder, never past its cap", () => {
    const plain = flinchOf(at(40, { x: 0, y: 0, z: -0.18 }), 0).backRad;
    const blow = flinchOf(at(40 * 1.8, { x: 0, y: 0, z: -0.18 * 1.8 }, 140 * 1.8), 0).backRad;
    assert.ok(blow > plain * 1.5);
    assert.ok(flinchOf(at(60, { x: 0, y: 0, z: -5 }), 0).backRad <= FLINCH.mostRad);
  });
});
