import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { TERRACE } from "../../../src/visuals/arenas/quarry/layout.js";
import { bedAt, BEDS, layStrata } from "../../../src/visuals/arenas/quarry/strata.js";

describe("the quarry's beds of rock", () => {
  test("one a cut step, each unlike the one under it", () => {
    assert.equal(BEDS.length, TERRACE.steps);
    for (let k = 0; k < BEDS.length; k++) {
      assert.deepEqual(bedAt((k + 0.5) * TERRACE.riseM), BEDS[k]);
      if (k) assert.ok(Math.max(...BEDS[k]!.map((c, i) => Math.abs(c - BEDS[k - 1]![i]!))) >= 0.1, `${k} like ${k - 1}`);
    }
  });

  test("the ledge on top of a step is its own bed's, dusted back toward sandstone", () => {
    const y = TERRACE.riseM, positions = [0, y, 0, 0, y / 2, 0], normals = [0, 1, 0, 0, 0, -1];
    const colors = [0.5, 0.5, 0.5, 1, 0.5, 0.5, 0.5, 1];
    layStrata(positions, colors, normals);
    assert.ok(Math.abs(colors[4]! - 0.5 * BEDS[0]![0]) < 1e-9, "the face takes the bed's colour");
    assert.ok(colors[0]! > colors[4]! && colors[0]! < 0.5, "the ledge less of it");
    assert.equal(colors[3], 1);
  });
});
