import assert from "node:assert/strict";
import { test } from "node:test";
import { isMirrored, SIDE_OF } from "../../../src/ui/dialogue/sides.js";

test("you stand on the left and they on the right", () => {
  assert.deepEqual(SIDE_OF, { you: "left", them: "right" });
});

test("the two face each other: yours is turned round, theirs is as drawn", () => {
  assert.equal(isMirrored("you"), true);
  assert.equal(isMirrored("them"), false);
});
