import assert from "node:assert/strict";
import { test } from "node:test";
import { OFFER_BUTTONS } from "../../../src/ui/dialogue/offerButtons.js";

test("a shop trades; the barber's button is about hair", () => {
  assert.equal(OFFER_BUTTONS.shop, "Trade");
  assert.equal(OFFER_BUTTONS.haircut, "Choose a cut");
});
