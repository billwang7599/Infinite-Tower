import assert from "node:assert/strict";
import { test } from "node:test";
import { GENDERS } from "@infinite-tower/shared";
import { ROWS, stepped, valueOf, type Choices } from "../../../../src/ui/screens/creation/options.js";

const START: Choices = { gender: "girl" };

test("the only choice besides the name is boy or girl: everyone wears the same look", () => {
  assert.deepEqual(ROWS.map((r) => r.key), ["gender"]);
  assert.deepEqual(ROWS[0]!.options, GENDERS);
});

test("stepping wraps around both ways", () => {
  const gender = ROWS[0]!;
  assert.equal(valueOf(stepped(START, gender, 1), "gender"), "boy");
  assert.equal(valueOf(stepped(START, gender, -1), "gender"), "boy");
  assert.equal(valueOf(stepped({ gender: "boy" }, gender, 1), "gender"), "girl");
});
