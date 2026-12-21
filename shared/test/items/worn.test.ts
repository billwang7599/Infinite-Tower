import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { emptyEquipment, sameWorn, WORN_SLOTS, wornGear, type Equipment } from "../../src/index.js";

const wearing = (o: Partial<Equipment>): Equipment => ({ ...emptyEquipment(), ...o });

describe("wornGear: what others see a player wear on the overworld", () => {
  test("nothing worn shows nothing", () => {
    assert.deepEqual(wornGear(emptyEquipment()), {});
  });

  test("the hands, the cap, the head, the body, the back and the hip show, each by its item", () => {
    assert.deepEqual(
      wornGear(wearing({
        rightHand: "wooden-sword", leftHand: "wooden-shield", cap: "wool-cap", back: "canvas-backpack",
        hip: "training-quiver",
      })),
      { rightHand: "wooden-sword", leftHand: "wooden-shield", cap: "wool-cap", back: "canvas-backpack",
        hip: "training-quiver" },
    );
  });

  test("a cosmetic is seen over what it's worn over", () => {
    assert.deepEqual(wornGear(wearing({ cap: "wool-cap", capCosmetic: "feathered-hat" })), { cap: "feathered-hat" });
    assert.deepEqual(wornGear(wearing({ capCosmetic: "feathered-hat" })), { cap: "feathered-hat" });
  });

  test("rings, wrists and the belt are too small to see from the overworld's height, so they aren't sent", () => {
    const shown = wornGear(wearing({
      ring1: "copper-ring", leftWrist: "braided-bracelet", belt: "leather-belt",
    }));
    assert.deepEqual(shown, {});
    for (const slot of WORN_SLOTS) assert.ok(!["ring1", "leftWrist", "belt"].includes(slot));
  });

  test("sameWorn compares by what's shown, not by reference", () => {
    assert.ok(sameWorn({ cap: "wool-cap" }, { cap: "wool-cap" }));
    assert.ok(!sameWorn({ cap: "wool-cap" }, {}));
    assert.ok(!sameWorn({}, { rightHand: "sword" }));
    assert.ok(!sameWorn({ rightHand: "sword" }, { leftHand: "sword" }));
  });
});
