import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { emptyBagHint } from "../../../../src/ui/hud/inventory/emptyBag.js";

describe("emptyBagHint (the line under an empty bag)", () => {
  test("a new player, with nothing in the bag and the story not begun, is told boars drop things", () => {
    assert.match(emptyBagHint({ empty: true, questsKnown: 0 }), /Boars sometimes drop things/);
  });

  test("once a quest is known (kept on every death), an empty bag says nothing: it's no first-time hint after a death", () => {
    assert.equal(emptyBagHint({ empty: true, questsKnown: 1 }), "");
  });

  test("a bag with something in it says nothing", () => {
    assert.equal(emptyBagHint({ empty: false, questsKnown: 0 }), "");
  });
});
