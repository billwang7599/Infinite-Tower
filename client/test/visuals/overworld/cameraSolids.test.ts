import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { cameraSolids } from "../../../src/visuals/overworld/cameraSolids.js";
import type { Ledge } from "../../../src/visuals/overworld/scenery.js";

const rect = { x: 0, z: 0, w: 4, h: 6 };
const house = (ridge: "x" | "z" | null): Ledge => ({
  rect, topY: 4, look: "house",
  house: {
    walls: "stone", roof: ridge && "red", ridge, wallY: 2.5, door: null, chimney: false, sign: null, flowers: false, lantern: false, use: null,
  },
});

describe("what the camera makes room for", () => {
  test("walls, houses and cliffs; never columns, statues, stalls or lamps", () => {
    const looks = ["castle", "quarry", "column", "plinth", "counter", "gate", "lamp", "fountain", "hearth"] as const;
    const kept = looks.filter((look) => cameraSolids([{ rect, topY: 3, look }]).length > 0);
    assert.deepEqual(kept, ["castle", "quarry", "gate"]);
    assert.ok(cameraSolids([house("x")]).length > 0);
  });

  test("a pitched roof climbs to its ridge from the eaves, along the way it runs", () => {
    for (const ridge of ["x", "z"] as const) {
      const steps = cameraSolids([house(ridge)]);
      assert.equal(steps[0]!.topY, 2.5);
      assert.equal(steps.at(-1)!.topY, 4);
      const across = (s: (typeof steps)[number]) => (ridge === "x" ? s.rect.h : s.rect.w);
      const along = (s: (typeof steps)[number]) => (ridge === "x" ? s.rect.w : s.rect.h);
      steps.slice(1).forEach((s, i) => assert.ok(s.topY > steps[i]!.topY && across(s) < across(steps[i]!) && along(s) === along(steps[0]!)));
    }
  });

  test("a gate is open underneath, high enough to walk through", () => {
    const [gate] = cameraSolids([{ rect, topY: 5.4, look: "gate" }]);
    assert.ok(gate!.bottomY! > 1.6 && gate!.bottomY! < 3.5, `${gate!.bottomY}`);
    assert.equal(cameraSolids([{ rect, topY: 5.4, look: "castle" }])[0]!.bottomY, undefined);
  });

  test("a yard's wall is its own block, with no eaves", () => {
    assert.deepEqual(cameraSolids([house(null)]), [{ rect, topY: 4 }]);
  });
});
