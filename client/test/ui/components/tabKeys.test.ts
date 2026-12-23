import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { stepTab } from "../../../src/ui/components/tabKeys.js";

const TABS = ["controls", "display", "sound", "keys"] as const;

describe("stepTab (arrow keys over tabs and segmented choices)", () => {
  test("right and left move one along, wrapping round at the ends", () => {
    assert.equal(stepTab(TABS, "controls", "ArrowRight"), "display");
    assert.equal(stepTab(TABS, "keys", "ArrowRight"), "controls");
    assert.equal(stepTab(TABS, "controls", "ArrowLeft"), "keys");
  });

  test("Home and End jump to the first and the last", () => {
    assert.equal(stepTab(TABS, "sound", "Home"), "controls");
    assert.equal(stepTab(TABS, "display", "End"), "keys");
  });

  test("any other key, or a tab that isn't there, moves nothing", () => {
    assert.equal(stepTab(TABS, "sound", "Enter"), null);
    assert.equal(stepTab(TABS, "nowhere" as never, "ArrowRight"), null);
  });
});
