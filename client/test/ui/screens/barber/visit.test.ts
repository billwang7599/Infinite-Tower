import assert from "node:assert/strict";
import { test } from "node:test";
import { formatPrice } from "@infinite-tower/shared";
import { cutOffer } from "../../../../src/ui/screens/barber/visit.js";

const NOW = { style: "short", color: "black" } as const, NEW = { style: "short", color: "red" } as const;

test("another style or colour is ready to be paid for with just enough money", () => {
  assert.equal(cutOffer(NOW, NEW, 5, 5).ready, true);
  assert.equal(cutOffer(NOW, { style: "bob", color: "black" }, 5, 500).ready, true);
});

test("the hair you have already isn't", () => {
  assert.equal(cutOffer(NOW, { ...NOW }, 5, 500).ready, false);
});

test("too little money isn't, and says how much is missing, whatever is picked", () => {
  for (const picked of [NOW, NEW]) {
    const { ready, note } = cutOffer(NOW, picked, 5, 3);
    assert.equal(ready, false);
    assert.ok(note.includes(formatPrice(2)), note);
  }
});
