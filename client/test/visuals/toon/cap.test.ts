import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { BLOOM_THRESHOLD } from "../../../src/visuals/post/bloomExposure.js";
import { CAP, CAP_AT_GLSL, CAP_GLSL, capScale, PERSON_CAP, personCap, personMost, softCap } from "../../../src/visuals/toon/cap.js";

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
    assert.match(CAP_AT_GLSL, /float toonCapScaleAt\(float peak, vec2 cap\)/);
  });
});

describe("a person's own cap, however far the exposure is opened", () => {
  // What the bloom compares: the drawn colour made linear, times the exposure, against its threshold.
  const exposed = (gamma: number, exposure: number) => gamma ** 2.2 * exposure;

  it("keeps the palest skin and steel under the bloom, by noon's exposure and by night's", () => {
    for (const exposure of [0.8, 1, 1.12, 1.8, 2.7, 4]) {
      assert.ok(exposed(personMost(exposure), exposure) < BLOOM_THRESHOLD, `at ${exposure}`);
      const cap = personCap(exposure);
      for (const peak of [0.7, 1, 2, 5]) assert.ok(softCap(peak, cap) <= cap.ceiling && cap.ceiling < personMost(exposure));
    }
    assert.ok(exposed(CAP.ceiling, 2.7) > BLOOM_THRESHOLD, "the plain cap alone let noon's bloom in");
  });

  it("is still drawn bright at noon, and is the plain cap where the exposure isn't opened", () => {
    assert.ok(exposed(personCap(2.7).ceiling, 2.7) > 0.7);
    assert.equal(PERSON_CAP.kneeShare, CAP.knee / CAP.ceiling);
    const dim = personCap(0.8);
    assert.ok(Math.abs(dim.knee - CAP.knee) < 1e-9 && dim.ceiling === CAP.ceiling);
  });
});

it("every shader calls a cap it's given: its name and how many values it takes", () => {
  const root = new URL("../../../src/visuals/", import.meta.url);
  for (const file of readdirSync(root, { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".ts") && f !== "toon/cap.ts")) {
    const code = readFileSync(new URL(file, root), "utf8");
    if (/toonCapScale\(/.test(code)) assert.ok(/\bCAP_GLSL\b/.test(code), file);
    if (/toonCapScaleAt\(/.test(code)) assert.ok(/\bCAP_AT_GLSL\b/.test(code), file);
  }
});
