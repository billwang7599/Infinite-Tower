import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { feelBlow, newFlinch } from "../../../src/visuals/enemies/flinch.js";

const DT = 1 / 60;
const run = (seconds: number, f = newFlinch(), at?: (t: number) => Parameters<typeof feelBlow>[1]) => {
  const out: { x: number; z: number }[] = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    feelBlow(f, at?.(i * DT) ?? null, 0, DT);
    out.push({ x: f.x, z: f.z });
  }
  return out;
};

describe("a beast's drawn flinch", () => {
  test("is thrown the way the blow pushed, in its own frame, and settles", () => {
    // Facing +z (yaw 0): a push toward +x is to its right.
    const blow = { key: {}, x: 1, z: 0 };
    const f = newFlinch();
    const out = run(1.2, f, (t) => (t === 0 ? blow : null));
    const peak = out.reduce((a, b) => (Math.abs(b.x) > Math.abs(a.x) ? b : a));
    assert.ok(peak.x > 0.5, `peak ${peak.x}`);
    assert.ok(Math.abs(peak.z) < 1e-6);
    assert.ok(Math.abs(out.at(-1)!.x) < 0.05, "settled");
  });

  test("turned round, the same push is to its other side", () => {
    const f = newFlinch();
    feelBlow(f, { key: {}, x: 1, z: 0 }, Math.PI, DT);
    for (let i = 0; i < 6; i++) feelBlow(f, null, Math.PI, DT);
    assert.ok(f.x < 0);
  });

  test("never jumps: blows on top of each other move it smoothly", () => {
    const keys = [{}, {}, {}];
    const out = run(1, newFlinch(), (t) => {
      const i = [0, 0.1, 0.2].findIndex((at) => Math.abs(at - t) < DT / 2);
      return i >= 0 ? { key: keys[i]!, x: i === 1 ? -1 : 0, z: -1 } : null;
    });
    for (let i = 1; i < out.length; i++) {
      assert.ok(Math.hypot(out[i]!.x - out[i - 1]!.x, out[i]!.z - out[i - 1]!.z) < 0.26, `step ${i}`);
    }
    assert.ok(out.every((o) => Math.hypot(o.x, o.z) <= 1.0001), "never past full");
  });

  test("the same blow seen again on later frames counts once", () => {
    const blow = { key: {}, x: 0, z: -1 }, once = newFlinch(), again = newFlinch();
    feelBlow(once, blow, 0, DT);
    for (let i = 0; i < 5; i++) feelBlow(again, blow, 0, DT);
    for (let i = 0; i < 4; i++) feelBlow(once, null, 0, DT);
    assert.ok(Math.abs(once.z - again.z) < 1e-9);
  });
});
