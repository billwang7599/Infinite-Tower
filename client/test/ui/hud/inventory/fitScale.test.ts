import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { fitScale } from "../../../../src/ui/hud/inventory/BagGrid.js";
import { SCALE } from "../../../../src/ui/hud/inventory/grid.js";

describe("fitScale (an item picture in a small well)", () => {
  test("whole pixels where the picture fits, never past the bag's own scale", () => {
    assert.equal(fitScale(2.75), 2);
    assert.equal(fitScale(9), SCALE);
  });

  test("a picture longer than its room (a greatsword in a shop row) shrinks to fit rather than vanishing", () => {
    assert.ok(fitScale(44 / 64) > 0);
    assert.equal(fitScale(44 / 64), 44 / 64);
  });
});
