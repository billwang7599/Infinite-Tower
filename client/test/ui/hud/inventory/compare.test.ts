import { emptyEquipment, itemDef, weaponDamage, WEAPONS } from "@infinite-tower/shared";
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { compareWithWorn, wornCounterpart } from "../../../../src/ui/hud/inventory/compare.js";

const holding = (rightHand: "sword" | "greatsword" | null) => ({ ...emptyEquipment(), rightHand });

describe("compareWithWorn (a bag item's tooltip against what's worn)", () => {
  test("a weapon is weighed against the one in hand, with signed changes for each damage type that differs", () => {
    const c = compareWithWorn("greatsword", holding("sword"));
    assert.ok(c);
    assert.equal(c.worn, "sword");
    const slash = weaponDamage(WEAPONS.greatsword).slash - weaponDamage(WEAPONS.sword).slash;
    const line = c.lines.find((l) => l.label === "Slash");
    assert.ok(line);
    assert.equal(line.better, slash > 0);
    assert.match(line.change, slash > 0 ? /^\+/ : /^−/);
  });

  test("more weight is a change for the worse", () => {
    const c = compareWithWorn("greatsword", holding("sword"))!;
    const heavier = itemDef("greatsword").weight > itemDef("sword").weight;
    const weight = c.lines.find((l) => l.label === "Weight")!;
    assert.equal(weight.better, !heavier);
  });

  test("empty hands, the same item, or something that isn't worn: nothing to compare", () => {
    assert.equal(compareWithWorn("greatsword", holding(null)), null);
    assert.equal(compareWithWorn("sword", holding("sword")), null);
    assert.equal(compareWithWorn("bread", holding("sword")), null);
  });

  test("a weapon held in the left hand alone is still the one compared", () => {
    assert.equal(wornCounterpart("greatsword", { ...emptyEquipment(), leftHand: "sword" }), "sword");
  });
});
