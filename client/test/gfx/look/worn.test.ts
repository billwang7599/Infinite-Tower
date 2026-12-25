import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { emptyEquipment, itemDef, ITEMS, PLAYER_LOOK, WORN_SLOTS, wornGear, type ItemId, type WornGear } from "@infinite-tower/shared";
import { CHIBI_FACINGS, drawChibi } from "../../../src/gfx/look/look.js";
import { CLOTHES, lopsided, wornKey, wornWear } from "../../../src/gfx/look/worn/index.js";

const ids = Object.keys(ITEMS) as ItemId[];
const shownOn = (on: string) => ids.filter((id) => itemDef(id).wearable?.on === on);
const bare = Object.fromEntries(CHIBI_FACINGS.map((f) => [f, drawChibi(PLAYER_LOOK, f, wornWear({}))]));
const changed = (gear: WornGear, facing: (typeof CHIBI_FACINGS)[number]) => {
  const a = bare[facing]!.rgba, b = drawChibi(PLAYER_LOOK, facing, wornWear(gear)).rgba;
  let n = 0;
  for (let i = 0; i < a.length; i += 4) if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 3] !== b[i + 3]) n++;
  return n;
};

describe("worn gear on the overworld's chibi", () => {
  test("whatever is in their hands, they look the same and share the same pictures", () => {
    for (const id of shownOn("hand")) for (const hand of ["rightHand", "leftHand"] as const) {
      const others = { cap: "wool-cap", hip: "training-quiver" } as const;
      const without = wornGear({ ...emptyEquipment(), ...others }), holding = wornGear({ ...emptyEquipment(), ...others, [hand]: id });
      assert.equal(wornKey(holding), wornKey(without), `${id} in ${hand}`);
      assert.deepEqual(wornWear(holding), wornWear(without), `${id} in ${hand}`);
    }
    assert.ok(!lopsided(wornGear({ ...emptyEquipment(), rightHand: "sword" })));
  });

  test("every hat, pack and hip item has a drawing", () => {
    for (const on of ["cap", "back", "hip"]) {
      for (const id of shownOn(on)) assert.ok(CLOTHES[id], `${id} has no worn drawing`);
    }
  });

  test("each shows, from every side", () => {
    for (const id of [...shownOn("cap"), ...shownOn("back"), ...shownOn("hip")]) {
      const slot = itemDef(id).wearable!.on as "cap" | "back" | "hip";
      for (const facing of CHIBI_FACINGS) {
        assert.ok(changed({ [slot]: id }, facing) >= 4, `${id} doesn't show facing ${facing}`);
      }
    }
  });

  test("turned a quarter, a quiver stays on its own hip, whichever way it's turned", () => {
    for (const facing of ["frontQuarter", "backQuarter"] as const) {
      const draw = (gear: WornGear, mirrored: boolean) => drawChibi(PLAYER_LOOK, facing, wornWear(gear, mirrored)).rgba;
      assert.notDeepEqual(draw({ hip: "training-quiver" }, true), draw({ hip: "training-quiver" }, false), facing);
    }
    assert.ok(lopsided({ hip: "training-quiver" }) && !lopsided({ cap: "wool-cap" }));
  });

  test("the key tells apart gear that draws differently", () => {
    const sets: WornGear[] = [{}, { hip: "training-quiver" }, { cap: "wool-cap" }, { cap: "feathered-hat" },
      { hip: "training-quiver", cap: "wool-cap" }];
    assert.equal(new Set(sets.map(wornKey)).size, sets.length);
    assert.equal(wornKey({ cap: "wool-cap", hip: "training-quiver" }), wornKey({ hip: "training-quiver", cap: "wool-cap" }));
    assert.equal(WORN_SLOTS.length, wornKey({}).split("|").length);
  });
});
