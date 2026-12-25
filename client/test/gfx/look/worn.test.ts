import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { itemDef, ITEMS, PLAYER_LOOK, WORN_SLOTS, type ItemId, type WornGear } from "@infinite-tower/shared";
import { CHIBI_FACINGS, drawChibi } from "../../../src/gfx/look/look.js";
import { CLOTHES, HELD, lopsided, wornKey, wornWear } from "../../../src/gfx/look/worn/index.js";

const ids = Object.keys(ITEMS) as ItemId[];
const shownOn = (on: string) => ids.filter((id) => itemDef(id).wearable?.on === on);
const bare = Object.fromEntries(CHIBI_FACINGS.map((f) => [f, drawChibi(PLAYER_LOOK, f, wornWear({}))]));
const changed = (gear: WornGear, facing: (typeof CHIBI_FACINGS)[number]) => {
  const a = bare[facing]!.rgba, b = drawChibi(PLAYER_LOOK, facing, wornWear(gear)).rgba;
  let n = 0;
  for (let i = 0; i < a.length; i += 4) if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 3] !== b[i + 3]) n++;
  return n;
};
/** Pixels `gear` draws where the bare chibi has none: what stands clear of the body. */
const clear = (gear: WornGear, facing: (typeof CHIBI_FACINGS)[number]) => {
  const a = bare[facing]!.rgba, b = drawChibi(PLAYER_LOOK, facing, wornWear(gear)).rgba;
  let n = 0;
  for (let i = 0; i < a.length; i += 4) if (!a[i + 3] && b[i + 3]) n++;
  return n;
};

describe("worn gear on the overworld's chibi", () => {
  test("every item a hand can hold has a drawing", () => {
    for (const id of shownOn("hand")) assert.ok(HELD[id], `${id} has no held drawing`);
  });

  test("every hat, pack and hip item has a drawing", () => {
    for (const on of ["cap", "back", "hip"]) {
      for (const id of shownOn(on)) assert.ok(CLOTHES[id], `${id} has no worn drawing`);
    }
  });

  test("each shows, from every side, in either hand", () => {
    for (const id of shownOn("hand")) {
      for (const hand of ["rightHand", "leftHand"] as const) {
        for (const facing of CHIBI_FACINGS) {
          assert.ok(changed({ [hand]: id }, facing) >= 4, `${id} in ${hand} doesn't show facing ${facing}`);
        }
      }
    }
    for (const id of [...shownOn("cap"), ...shownOn("back"), ...shownOn("hip")]) {
      const slot = itemDef(id).wearable!.on as "cap" | "back" | "hip";
      for (const facing of CHIBI_FACINGS) {
        assert.ok(changed({ [slot]: id }, facing) >= 4, `${id} doesn't show facing ${facing}`);
      }
    }
  });

  test("a held bow stands clear of the body, not lost against it, from every side", () => {
    for (const hand of ["rightHand", "leftHand"] as const) {
      for (const facing of CHIBI_FACINGS) {
        const n = clear({ [hand]: "training-bow" }, facing), least = facing === "side" ? 20 : 40;
        assert.ok(n >= least, `the bow in ${hand} facing ${facing}: ${n} pixels clear of the body, want ${least}`);
      }
    }
  });

  test("a blade and a shield both show at once", () => {
    for (const facing of CHIBI_FACINGS) {
      const sword = changed({ rightHand: "sword" }, facing), both = changed({ rightHand: "sword", leftHand: "wooden-shield" }, facing);
      assert.ok(both > sword, `facing ${facing}: ${both} vs ${sword}`);
    }
  });

  test("turned a quarter, a thing stays in its own hand, whichever way it's turned", () => {
    for (const facing of ["frontQuarter", "backQuarter"] as const) {
      const draw = (gear: WornGear, mirrored: boolean) => drawChibi(PLAYER_LOOK, facing, wornWear(gear, mirrored)).rgba;
      assert.deepEqual(draw({ rightHand: "sword" }, true), draw({ leftHand: "sword" }, false), facing);
      assert.notDeepEqual(draw({ rightHand: "sword" }, true), draw({ rightHand: "sword" }, false), facing);
      assert.notDeepEqual(draw({ hip: "training-quiver" }, true), draw({ hip: "training-quiver" }, false), facing);
    }
    assert.ok(lopsided({ leftHand: "sword" }) && lopsided({ hip: "training-quiver" }) && !lopsided({ cap: "wool-cap" }));
  });

  test("the key tells apart gear that draws differently", () => {
    const sets: WornGear[] = [{}, { rightHand: "sword" }, { leftHand: "sword" }, { cap: "wool-cap" },
      { rightHand: "sword", cap: "wool-cap" }];
    assert.equal(new Set(sets.map(wornKey)).size, sets.length);
    assert.equal(wornKey({ cap: "wool-cap", rightHand: "sword" }), wornKey({ rightHand: "sword", cap: "wool-cap" }));
    assert.equal(WORN_SLOTS.length, wornKey({}).split("|").length);
  });
});
