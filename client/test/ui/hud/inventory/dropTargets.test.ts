import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { NO_MOUSE, type BagMouse } from "../../../../src/ui/hud/inventory/bagMouse.js";
import { slotWhileDragging } from "../../../../src/ui/hud/inventory/dropTargets.js";

const dragging = (item: "sword" | "bread"): BagMouse =>
  ({ ...NO_MOUSE, drag: { item, from: { in: "bag", x: 0, y: 0 }, grip: { x: 0, y: 0 }, turned: false } } as BagMouse);

describe("slotWhileDragging (where a dragged item could be worn)", () => {
  test("a sword lights the hands and dims the rest", () => {
    assert.equal(slotWhileDragging(dragging("sword"), "rightHand"), "takes");
    assert.equal(slotWhileDragging(dragging("sword"), "leftHand"), "takes");
    assert.equal(slotWhileDragging(dragging("sword"), "head"), "refuses");
  });

  test("something never worn dims every slot", () => {
    assert.equal(slotWhileDragging(dragging("bread"), "rightHand"), "refuses");
  });

  test("with nothing dragged, slots show as they are", () => {
    assert.equal(slotWhileDragging(NO_MOUSE, "rightHand"), null);
  });
});
