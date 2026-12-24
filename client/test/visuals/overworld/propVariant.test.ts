import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { PROP_VARIANTS, propVariant } from "../../../src/visuals/overworld/propVariant.js";
import type { Prop } from "../../../src/visuals/overworld/scenery.js";

const flower = (x: number, z: number): Prop => ({ kind: "flowers", x, y: 0, z, scale: 1 });

describe("which picture a prop shows", () => {
  test("a meadow's flowers come in every colour, mostly in drifts of one", () => {
    const seen = new Set<number>();
    let same = 0, pairs = 0;
    for (let x = 0; x < 60; x += 0.7) {
      for (let z = 0; z < 60; z += 0.9) {
        const v = propVariant(flower(x, z), true);
        seen.add(v);
        assert.ok(v >= 0 && v < PROP_VARIANTS.flowers!);
        pairs++;
        if (v === propVariant(flower(x + 0.35, z + 0.2), true)) same++;
      }
    }
    assert.equal(seen.size, PROP_VARIANTS.flowers);
    assert.ok(same / pairs > 0.55, `neighbours alike ${(same / pairs).toFixed(2)}`);
  });

  test("the same spot always shows the same picture; other kinds and the pixel look have one", () => {
    assert.equal(propVariant(flower(3.2, 7.9), true), propVariant(flower(3.2, 7.9), true));
    assert.equal(propVariant({ ...flower(3, 7), kind: "tuft" }, true), 0);
    assert.equal(propVariant(flower(3, 7), false), 0);
  });
});
