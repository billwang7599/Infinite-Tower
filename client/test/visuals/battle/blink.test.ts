import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { blinkedOut } from "../../../src/visuals/battle/blink.js";

describe("blinking while hurt can't hurt again", () => {
  test("another fighter blinks out on and off through its invulnerability", () => {
    const shown = Array.from({ length: 16 }, (_, i) => blinkedOut(true, i / 32 + 0.001, false));
    assert.ok(shown.includes(true) && shown.includes(false));
    assert.equal(blinkedOut(true, 0, false), false, "not hurt");
    assert.equal(blinkedOut(false, 0.1, false), false, "dead");
  });

  test("your own body never vanishes: its hit flash shows the hit instead", () => {
    for (let i = 0; i < 16; i++) assert.equal(blinkedOut(true, i / 32 + 0.001, true), false);
  });
});
