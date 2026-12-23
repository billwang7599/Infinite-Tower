import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { synth, SYNTH_LENGTH_S, SYNTH_NAMES, type SynthName } from "../../src/audio/synth.js";

const RATE = 44100;
const peakAt = (x: Float32Array) => x.reduce((best, v, i) => (Math.abs(v) > Math.abs(x[best]!) ? i : best), 0);
/** Zero crossings a second over the first `s`: a rough pitch, enough to tell low from high. */
const crossings = (x: Float32Array, s: number) => {
  let n = 0;
  for (let i = 1; i < s * RATE; i++) if ((x[i - 1]! < 0) !== (x[i]! < 0)) n++;
  return n / s;
};

describe("the made sounds", () => {
  test("each is its length, never clips, and is the same every time", () => {
    for (const name of SYNTH_NAMES) {
      const a = synth(name, RATE), b = synth(name, RATE);
      assert.equal(a.length, Math.round(SYNTH_LENGTH_S[name] * RATE), name);
      assert.ok(a.every((v) => Math.abs(v) <= 0.9 + 1e-6), name);
      assert.deepEqual(a, b, name);
    }
  });

  test("each hits on the contact: its loudest moment within the first 60 ms", () => {
    for (const name of SYNTH_NAMES) {
      if (name === "grind") continue; // swells over its split second, on purpose
      assert.ok(peakAt(synth(name, RATE)) / RATE < 0.06, name);
    }
  });

  test("the thump and toll sit low, the bell high", () => {
    const pitch = (n: SynthName) => crossings(synth(n, RATE), 0.1);
    assert.ok(pitch("thump") < 600, `thump ${pitch("thump")}`);
    assert.ok(pitch("toll") < 600, `toll ${pitch("toll")}`);
    assert.ok(pitch("bell") > 2000, `bell ${pitch("bell")}`);
  });
});
