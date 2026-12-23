import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { cycleFocus } from "../../../src/ui/components/focusTrap.js";

describe("cycleFocus (Tab inside a modal)", () => {
  test("Tab goes on, and from the last back to the first", () => {
    assert.equal(cycleFocus(0, 3, false), 1);
    assert.equal(cycleFocus(2, 3, false), 0);
  });

  test("Shift+Tab goes back, and from the first round to the last", () => {
    assert.equal(cycleFocus(1, 3, true), 0);
    assert.equal(cycleFocus(0, 3, true), 2);
  });

  test("from outside the modal, Tab enters at the first and Shift+Tab at the last; with nothing to focus, nowhere", () => {
    assert.equal(cycleFocus(-1, 3, false), 0);
    assert.equal(cycleFocus(-1, 3, true), 2);
    assert.equal(cycleFocus(-1, 0, false), -1);
  });
});
